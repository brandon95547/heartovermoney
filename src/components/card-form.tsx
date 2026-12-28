"use client";

// The one place a card is typed: paying for an order, starting a membership and changing its
// card. Square's frame takes the number and gives back a one-time token, which is all the
// action receives. `cents` is charged now; without it the card is only saved.
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Message } from "@/components/form-message";
import { buttonClass } from "@/components/ui";
import type { CardFormConfig } from "@/lib/payments/config";
import { type SquareCard, loadSquare } from "@/lib/square-form";

export type CardState = { error?: string } | undefined;

const NOT_LOADED = "The card form didn't load. Check your connection, then try again.";
const CHECK_CARD = "Check the card's details and try again.";

export function CardForm({ config, action, fields, label, cents, email }: {
  config: CardFormConfig | null;
  action: (state: CardState, form: FormData) => Promise<CardState>;
  fields?: Record<string, string>;
  label: string;
  cents?: number;
  email: string;
}) {
  if (!config) return <p className="rounded-md bg-fog p-4 text-sm">Card payments aren&apos;t on yet. Please come back soon.</p>;
  return <Card {...{ config, action, fields, label, cents, email }} />;
}

function Card({ config, action, fields = {}, label, cents, email }: React.ComponentProps<typeof CardForm> & { config: CardFormConfig }) {
  const { script, appId, locationId, sandbox } = config;
  const [state, send, sending] = useActionState(action, undefined);
  const [phase, setPhase] = useState<"loading" | "ready" | "failed" | "checking">("loading");
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const card = useRef<SquareCard | null>(null);

  useEffect(() => {
    let gone = false;
    let made: SquareCard | null = null;
    (async () => {
      try {
        const square = await loadSquare(script);
        if (gone) return;
        made = await square.payments(appId, locationId).card();
        if (!gone && box.current) await made.attach(box.current);
        if (gone) { await made.destroy(); return; }
        card.current = made;
        setPhase("ready");
      } catch (err) {
        console.error(err);
        if (!gone) setPhase("failed");
      }
    })();
    return () => {
      gone = true;
      if (card.current) { card.current.destroy().catch(() => {}); card.current = null; }
    };
  }, [script, appId, locationId, attempt]);

  const busy = phase === "checking" || sending;

  async function pay(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!card.current || busy) return;
    const form = new FormData(e.currentTarget);
    setProblem(null);
    setPhase("checking");
    try {
      const result = await card.current.tokenize({
        // Square refuses an amount or a currency when a card is only being saved.
        ...(cents ? { intent: "CHARGE", amount: (cents / 100).toFixed(2), currencyCode: "USD" } : { intent: "STORE" }),
        billingContact: { email }, customerInitiated: true, sellerKeyedIn: false,
      });
      if (result.status === "OK" && result.token) {
        form.set("token", result.token);
        startTransition(() => send(form));
      } else {
        console.error("Square didn't accept the card form", result.errors);
        setProblem(CHECK_CARD);
      }
    } catch (err) {
      console.error(err);
      setProblem(CHECK_CARD);
    }
    setPhase("ready");
  }

  return (
    <form onSubmit={pay} className="space-y-4">
      {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      {phase === "failed" ? (
        <div className="space-y-3 rounded-md bg-fog p-4 text-sm">
          <p role="alert">{NOT_LOADED}</p>
          <button type="button" onClick={() => { setPhase("loading"); setAttempt((n) => n + 1); }} className={buttonClass("outline")}>Try again</button>
        </div>
      ) : (
        // The height of Square's frame with its line for messages, so nothing below it moves.
        <div role="group" aria-label="Card details" className="min-h-[89px]">
          {phase === "loading" && <p role="status" className="flex h-12 items-center rounded-md bg-fog px-4 text-sm text-muted">Loading the card form…</p>}
          <div ref={box} />
        </div>
      )}
      <button disabled={phase !== "ready" || sending} className={buttonClass("black", "w-full")}>{busy ? "One moment…" : label}</button>
      <Message state={problem ? { error: problem } : busy ? undefined : state} />
      <p className="text-center text-xs text-muted">
        {sandbox
          ? "This is a test site: no real card is charged. Use card 4111 1111 1111 1111, any future date, CVV 111 and any ZIP code."
          : "Your card is handled by Square. We never see its number."}
      </p>
    </form>
  );
}
