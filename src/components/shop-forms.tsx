"use client";

// Forms that buy: Add to cart, Buy Now, Place bid and checkout. Each shows the action's
// message (an error, or a confirmation) under its button.
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { addToCart, buyNow, checkout, placeBid, type ActionState } from "@/app/actions/shop";
import { buttonClass } from "@/components/ui";
import { withNext } from "@/lib/next-path";
import { useKeptForm } from "@/lib/use-kept-form";

function Message({ state }: { state: ActionState }) {
  if (state?.error) return <p role="alert" className="mt-2 text-sm text-alert">{state.error}</p>;
  if (state?.ok) return <p role="status" className="mt-2 text-sm text-go">{state.ok}</p>;
  return null;
}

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
            {buying ? "Buying…" : buyNowLabel}
          </button>
        </form>
        <button type="button" disabled={!canBid} onClick={() => setBidOpen((o) => !o)} className={buttonClass("primary", "w-full")}>
          Place bid
        </button>
      </div>
      <Message state={buyState} />
      {bidOpen && canBid && (
        <form {...bidForm} className="mt-4 flex items-center gap-3">
          <input type="hidden" name="lotId" value={lotId} />
          <label className="flex h-12 flex-1 items-center rounded-full bg-fog px-5">
            <span className="mr-1 font-semibold">$</span>
            <span className="sr-only">Your bid in dollars</span>
            <input ref={amount} name="amount" type="number" inputMode="numeric" min={minBidDollars} step="25" defaultValue={minBidDollars} required
              className="w-full bg-transparent text-base font-semibold outline-none" />
          </label>
          <button disabled={bidding} className={buttonClass("black")}>{bidding ? "Bidding…" : "Bid"}</button>
        </form>
      )}
      <Message state={bidState} />
    </div>
  );
}

// `guest`: not signed in, so the form asks for an email for the receipt (checkout as a guest).
export function CheckoutForm({ totalLabel, defaultAddress, guest = false }: { totalLabel: string; defaultAddress: string; guest?: boolean }) {
  const { state, pending, form } = useKeptForm(checkout);
  const [ship, setShip] = useState(false);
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
      <Message state={state} />
      <button disabled={pending} className={buttonClass("black", "w-full")}>
        {pending ? "Placing order…" : `Place order · ${totalLabel}`}
      </button>
      <p className="text-center text-xs text-muted">Test mode: no card is charged.</p>
    </form>
  );
}
