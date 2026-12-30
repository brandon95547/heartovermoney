"use client";

// Forms that buy: Add to cart, Buy Now, Place bid and checkout. Each shows the action's
// message (an error, or a confirmation) under its button.
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { addToCart, buyNow, checkout, placeBid } from "@/app/actions/shop";
import { Message } from "@/components/form-message";
import { buttonClass } from "@/components/ui";
import { withNext } from "@/lib/next-path";
import { useKeptForm } from "@/lib/use-kept-form";

// Add to cart, as in the design, for everyone: signing in (and, for art, a VIP membership) is
// only needed at checkout. `vipNote` says so under the button when it applies.
export function AddToCart({ slug, soldOut, vipNote }: { slug: string; soldOut: boolean; vipNote?: string }) {
  const [state, action, pending] = useActionState(addToCart, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      <button disabled={soldOut || pending} className={buttonClass("primary", "w-44")}>
        {soldOut ? "Sold out" : pending ? "Adding…" : "Add to cart"}
      </button>
      {vipNote && !soldOut && (
        <p className="mt-2 text-sm text-muted">{vipNote} <Link href={withNext("/membership", `/art/${slug}`)} className="font-semibold text-vip underline">See memberships</Link></p>
      )}
      <Message state={state} />
    </form>
  );
}

export function LotActions({ lotId, canBuyNow, canBid, minBidDollars, buyNowLabel }: {
  lotId: string; canBuyNow: boolean; canBid: boolean; minBidDollars: number; buyNowLabel: string;
}) {
  const [buyState, buyAction, buying] = useActionState(buyNow, undefined);
  const { state: bidState, pending: bidding, form: bidForm } = useKeptForm(placeBid);
  const [bidOpen, setBidOpen] = useState(false);
  const [auto, setAuto] = useState(false);
  const amount = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = amount.current;
    if (input && Number(input.value) < minBidDollars) input.value = String(minBidDollars);
  }, [minBidDollars]);
  return (
    <div>
      <div className="grid grid-cols-2 gap-3">
        <form action={buyAction}>
          <input type="hidden" name="lotId" value={lotId} />
          <button disabled={!canBuyNow || buying} className={buttonClass("primary", "w-full")}>
            {buying ? "One moment…" : buyNowLabel}
          </button>
        </form>
        <button type="button" disabled={!canBid} onClick={() => setBidOpen((o) => !o)} className={buttonClass("primary", "w-full")}>
          Place bid
        </button>
      </div>
      <Message state={buyState} />
      {bidOpen && canBid && (
        <form {...bidForm} className="mt-4">
          <input type="hidden" name="lotId" value={lotId} />
          <div className="flex items-center gap-3">
            <label className="flex h-12 flex-1 items-center rounded-full bg-fog px-5">
              <span className="mr-1 font-semibold">$</span>
              <span className="sr-only">{auto ? "Your highest bid in dollars" : "Your bid in dollars"}</span>
              <input ref={amount} name="amount" type="number" inputMode="numeric" min={minBidDollars} step={auto ? "1" : "25"} defaultValue={minBidDollars} required
                className="w-full bg-transparent text-base font-semibold outline-none" />
            </label>
            <button disabled={bidding} className={buttonClass("black")}>{bidding ? "Bidding…" : "Bid"}</button>
          </div>
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-2.5 text-sm short:min-h-8">
            <input type="checkbox" name="auto" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="size-[18px] shrink-0 accent-ink" />
            <span>Make this my highest bid and bid for me</span>
          </label>
          {auto && <p className="text-xs text-muted">We bid only as much as it takes to keep you ahead, up to this amount.</p>}
        </form>
      )}
      <Message state={bidState} />
    </div>
  );
}

// `guest`: not signed in, so the form asks for an email for the receipt (checkout as a guest),
// then for the code emailed to it.
export function CheckoutForm({ totalLabel, defaultAddress, guest = false }: { totalLabel: string; defaultAddress: string; guest?: boolean }) {
  const { state, pending, form } = useKeptForm(checkout);
  const [ship, setShip] = useState(false);
  const sentTo = guest ? state?.confirm : undefined;
  const code = useRef<HTMLInputElement>(null);
  // An empty box asks the server for a new code.
  const sendAgain = () => {
    if (!code.current) return;
    code.current.value = "";
    code.current.form?.requestSubmit();
  };
  return (
    <form {...form} className="space-y-4">
      {guest && (
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">Email for your receipt</span>
          <input name="email" type="email" autoComplete="email" required className="h-12 w-full rounded-md bg-fog px-4 text-base outline-none focus:ring-2 focus:ring-ink/20" />
        </label>
      )}
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="sr-only">How you&apos;ll receive it</legend>
        {[["pickup", "Claim at the event"], ["ship", "Ship to me"]].map(([v, label]) => (
          <label key={v} className={`flex h-12 cursor-pointer items-center justify-center rounded-full border text-sm font-semibold ${(v === "ship") === ship ? "border-ink bg-ink text-white" : "border-line"}`}>
            <input type="radio" name="fulfillment" value={v} checked={(v === "ship") === ship} onChange={() => setShip(v === "ship")} className="sr-only" />
            {label}
          </label>
        ))}
      </fieldset>
      {ship && (
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">Shipping address</span>
          <textarea name="address" rows={3} required defaultValue={defaultAddress} className="w-full rounded-md bg-fog p-4 text-base outline-none focus:ring-2 focus:ring-ink/20" />
        </label>
      )}
      {sentTo && (
        <div>
          <input type="hidden" name="sentTo" value={sentTo} />
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted">6-digit code from your email</span>
            <input ref={code} name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus className="h-12 w-full rounded-md bg-fog px-4 text-base tracking-widest outline-none focus:ring-2 focus:ring-ink/20" />
          </label>
          <button type="button" disabled={pending} onClick={sendAgain} className="mt-1 h-11 text-sm font-semibold underline">Send a new code</button>
        </div>
      )}
      <Message state={state} />
      <button disabled={pending} className={buttonClass("black", "w-full")}>
        {pending ? "One moment…" : `${sentTo ? "Confirm and pay" : "Continue to pay"} · ${totalLabel}`}
      </button>
    </form>
  );
}
