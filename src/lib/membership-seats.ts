// Seats: the 700 Club has 700 (its tier and the one above it share them), and Super Optimistic VIP
// has 100 of its own. A member moving within the club keeps their seat. A seat is also held for
// someone whose first payment is going through, or who moves to the tier at their next renewal.
// Server-only.
import "server-only";
import { and, eq, inArray, ne, or, sql } from "drizzle-orm";
import { type Db, type Tx, db, schema as s } from "@/db";
import { CLUB_SEATS, CLUB_TIER_IDS, type TierId, tierById } from "@/lib/membership";

const holdersOf = async (tiers: TierId[], on: Db) =>
  (await on.select({ n: sql<number>`count(*)::int` }).from(s.users)
    .leftJoin(s.subscriptions, and(eq(s.subscriptions.userId, s.users.id), ne(s.subscriptions.status, "ended")))
    .where(or(inArray(s.users.membershipTier, tiers), inArray(s.subscriptions.tier, tiers), inArray(s.subscriptions.nextTier, tiers))))[0].n;

export const clubSeatsTaken = (on: Db = db) => holdersOf(CLUB_TIER_IDS, on);

export const tierSeatsTaken = (tierId: TierId, on: Db = db) => holdersOf([tierId], on);

// Taking a seat happens one at a time, so two people can't both get the last one.
export const lockSeats = (tx: Tx) => tx.execute(sql`select pg_advisory_xact_lock(hashtext('membership seats'))`);

// Why someone on `currentTier` can't move to `tierId`, or null when there's a seat for them.
export async function seatProblem(tierId: string, currentTier: string | null, on: Db = db) {
  const tier = tierById(tierId);
  if (!tier || tierId === currentTier) return null;
  if (tier.club && !tierById(currentTier)?.club && (await clubSeatsTaken(on)) >= CLUB_SEATS) {
    return `All ${CLUB_SEATS} seats in the 700 Club are taken.`;
  }
  if (tier.seats && (await tierSeatsTaken(tier.id, on)) >= tier.seats) {
    return `All ${tier.seats} ${tier.name} seats are taken.`;
  }
  return null;
}
