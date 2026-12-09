"use client";

// Buying a ticket, and claiming a partner giveaway's free VIP early entry. Each shows the
// action's message under its button.
import { useActionState } from "react";
import { buyTicket, claimGiveaway, type TicketState } from "@/app/actions/tickets";
import { buttonClass } from "@/components/ui";

function Message({ state }: { state: TicketState }) {
  return state?.error ? <p role="alert" className="mt-2 text-sm text-alert">{state.error}</p> : null;
}

export function BuyTicket({ slug, kind, label, variant = "black" }: { slug: string; kind: "general" | "vip_early"; label: string; variant?: "black" | "outline" }) {
  const [state, action, pending] = useActionState(buyTicket, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="kind" value={kind} />
      <button disabled={pending} className={buttonClass(variant, "w-full")}>{pending ? "Buying…" : label}</button>
      <Message state={state} />
    </form>
  );
}

// Once the last free entry goes, the page says so and offers the tickets instead.
export function ClaimGiveaway({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [state, action, pending] = useActionState(claimGiveaway, undefined);
  if (state?.closed) return <>{children}</>;
  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      <button disabled={pending} className={buttonClass("black", "w-full")}>{pending ? "Claiming…" : "Claim your free VIP early entry"}</button>
      <Message state={state} />
    </form>
  );
}
