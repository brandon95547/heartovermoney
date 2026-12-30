// Taking a bid on a lot: who may, what it does to the price (src/lib/auctions.ts), and the extra
// time a late bid adds. One transaction, with the lot locked, so two bids can't pass each other.
import "server-only";
import { asc, desc, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { LATE_BID_MS, isHidden, resolveBid, type Leader } from "@/lib/auctions";
import { money } from "@/lib/format";
import { VIP_FROM } from "@/lib/membership";
import { OrderError } from "@/lib/payments/goods";

// At the live auction anyone signed in can bid, except on art (the client's "art is VIP only").
const ART_LOT_VIP_ONLY = `Art lots are for VIP members. Become a VIP from ${VIP_FROM} a month.`;
// Well above any lot, and inside what the database's whole numbers hold.
const MOST_CENTS = 1_000_000_00;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function leadingBid(lotId: string, from: Tx | typeof db = db): Promise<Leader | null> {
  const [top] = await from.select({ userId: s.bids.userId, cents: s.bids.amountCents, maxCents: s.bids.maxCents }).from(s.bids)
    .where(eq(s.bids.lotId, lotId)).orderBy(desc(s.bids.amountCents), asc(s.bids.createdAt)).limit(1);
  return top ?? null;
}

// The highest bid this person set on a lot they lead, for them alone to see.
export async function myBidLimit(lotId: string, userId: string): Promise<number | null> {
  const top = await leadingBid(lotId);
  return top?.userId === userId ? top.maxCents : null;
}

export type BidResult = {
  error?: string;
  ok?: string;
  // Whether anything about the lot changed, and whom to tell they've been passed.
  changed?: boolean;
  outbid?: { userId: string; lotId: string; title: string; cents: number };
};

export async function takeBid(user: { id: string; isVip: boolean }, lotId: string, cents: number, auto: boolean): Promise<BidResult> {
  if (cents > MOST_CENTS) return { error: "Enter a smaller amount." };
  try {
    return await db.transaction(async (tx): Promise<BidResult> => {
      await tx.execute(sql`select id from ${s.lots} where id = ${lotId} for update`);
      const [lot] = await tx.select().from(s.lots).where(eq(s.lots.id, lotId)).limit(1);
      const now = new Date();
      if (!lot || lot.status !== "open") throw new OrderError("Bidding on this lot has closed.");
      if (isHidden(lot, now)) throw new OrderError("This lot isn't listed yet.");
      if (lot.isArt && !user.isVip) throw new OrderError(ART_LOT_VIP_ONLY);
      if (now < lot.auctionStartsAt) throw new OrderError("Bidding opens when the live auction starts at the event.");
      if (now > lot.auctionEndsAt) throw new OrderError("Bidding on this lot has closed.");

      const leader = await leadingBid(lotId, tx);
      const outcome = resolveBid(lot, leader, user.id, cents, auto);
      if ("error" in outcome) throw new OrderError(outcome.error);
      if (outcome.limit) {
        await tx.update(s.bids).set({ maxCents: outcome.limit })
          .where(sql`${s.bids.id} = (select id from ${s.bids} where ${eq(s.bids.lotId, lotId)} order by ${desc(s.bids.amountCents)}, ${asc(s.bids.createdAt)} limit 1)`);
        return { ok: `Your highest bid is now ${money(outcome.limit)}.`, changed: true };
      }
      await tx.insert(s.bids).values(outcome.bids.map((b) => ({ ...b, lotId })));
      if (lot.auctionEndsAt.getTime() - now.getTime() < LATE_BID_MS) {
        await tx.update(s.lots).set({ auctionEndsAt: new Date(now.getTime() + LATE_BID_MS) }).where(eq(s.lots.id, lotId));
      }
      const price = Math.max(...outcome.bids.map((b) => b.amountCents));
      if (outcome.beaten) {
        return { error: `Another bidder's highest bid is still ahead of yours. The current bid is ${money(price)}.`, changed: true };
      }
      return {
        ok: auto ? `Your highest bid is set at ${money(cents)}. The current bid is ${money(price)}.` : "Your bid is in.",
        changed: true,
        // Raising your own leading bid outbids nobody.
        outbid: leader && leader.userId !== user.id ? { userId: leader.userId, lotId, title: lot.title, cents: price } : undefined,
      };
    });
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    throw err;
  }
}
