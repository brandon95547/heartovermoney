// Where an auction lot stands, for its page and the Auctions list:
//   early   before the event, with a Buy Now price VIPs can take
//   preview before the event, no Buy Now: look now, bid at the live auction
//   live    the live auction is on
//   closed  sold, or the auction is over
export type LotPhase = "early" | "preview" | "live" | "closed";

export function lotPhase(
  lot: { status: string; buyNowCents: number | null; auctionStartsAt: Date; auctionEndsAt: Date },
  now: Date = new Date(),
): LotPhase {
  if (lot.status !== "open" || now > lot.auctionEndsAt) return "closed";
  if (now >= lot.auctionStartsAt) return "live";
  return lot.buyNowCents ? "early" : "preview";
}

export const PHASE_LABEL: Record<LotPhase, string> = {
  early: "VIP early Buy Now",
  preview: "Preview",
  live: "Live bidding",
  closed: "Closed",
};

// The heading of a lot's own page.
export const PHASE_TITLE: Record<LotPhase, string> = {
  early: "Buy Now",
  preview: "Auction Preview",
  live: "Live Auction",
  closed: "Auction",
};

// Whether the lot is still hidden from the site, waiting for its listing time.
export const isHidden = (lot: { listedAt: Date | null }, now: Date = new Date()) => !!lot.listedAt && now < lot.listedAt;

// The least the next bid can be: the starting bid, then the top bid and a step on top of it.
export function minimumBid(lot: { startingBidCents: number }, topBidCents: number | null): number {
  if (!topBidCents) return lot.startingBidCents;
  return topBidCents + (topBidCents < 100_000 ? 2_500 : 5_000);
}

// Who may bid once the live auction opens: VIPs on art lots, anyone signed in on the rest.
export const canBidOn = (lot: { isArt: boolean }, isVip: boolean) => isVip || !lot.isArt;

type Priced = {
  status: string; buyNowCents: number | null; startingBidCents: number; topBidCents: number | null; soldCents: number | null;
};

// Where the bidding stands on a lot, or what it sold for, and what to call that figure.
export function bidPrice(lot: Priced, phase: LotPhase): { label: string; cents: number } {
  const cents = lot.topBidCents ?? lot.startingBidCents;
  if (lot.status === "sold") return { label: "Sold for", cents: lot.soldCents ?? cents };
  if (phase === "closed") return { label: lot.topBidCents ? "Highest bid" : "Started at", cents };
  return { label: lot.topBidCents ? "Current bid" : "Starting bid", cents };
}

// What a lot that is over is called, on a card or in a list.
export const closedLabel = (lot: { status: string }) => (lot.status === "sold" ? "Sold" : "Closed");

// The one price a lot shows on a card or in a list: Buy Now while VIPs can still take it early,
// and where the bidding stands after that.
export function lotPrice(lot: Priced, phase: LotPhase): { label: string; cents: number } {
  return phase === "early" && lot.buyNowCents ? { label: "Buy Now", cents: lot.buyNowCents } : bidPrice(lot, phase);
}

// How a bidder stands on a lot: nothing when they haven't bid on it.
export function bidStanding(myTopCents: number | undefined, topBidCents: number | null): "leading" | "outbid" | null {
  if (myTopCents === undefined || topBidCents === null) return null;
  return myTopCents >= topBidCents ? "leading" : "outbid";
}

// How often an auction page fetches itself again: quickly while bidding is live, slowly while a
// lot waits to open, and not at all once everything on it is closed.
export function refreshSeconds(phases: LotPhase[]): number | null {
  if (phases.includes("live")) return 5;
  return phases.some((p) => p !== "closed") ? 30 : null;
}

// What a visitor who can't buy or bid on a lot yet needs to do, and where that starts.
export function lotNote(lot: { isArt: boolean }, phase: LotPhase, viewer: { isVip: boolean } | null): { text: string; to: "/signin" | "/membership" | null } | null {
  const before = phase === "early" || phase === "preview";
  if (phase === "closed") return null;
  if (!viewer) return { text: before ? "Buy Now is an early deal for VIP members." : "Sign in to bid.", to: "/signin" };
  if (phase === "early" && !viewer.isVip) return { text: "Buy Now before the event is an early deal for VIP members.", to: "/membership" };
  if (phase === "live" && !canBidOn(lot, viewer.isVip)) return { text: "Bidding on art is for VIP members.", to: "/membership" };
  return before && !lot.isArt ? { text: "Everyone signed in can bid when the live auction opens.", to: null } : null;
}
