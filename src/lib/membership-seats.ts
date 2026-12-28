// Seats: the 700 Club has 700 (its tier and the one above it share them), and Super Optimistic VIP
// has 100 of its own. A member moving within the club keeps their seat. Server-only.
import "server-only";
import { eq, inArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { CLUB_SEATS, CLUB_TIER_IDS, type TierId, tierById } from "@/lib/membership";

const membersOf = async (where: ReturnType<typeof eq>) =>
  (await db.select({ n: sql<number>`count(*)::int` }).from(s.users).where(where))[0].n;

export const clubSeatsTaken = () => membersOf(inArray(s.users.membershipTier, CLUB_TIER_IDS));

export const tierSeatsTaken = (tierId: TierId) => membersOf(eq(s.users.membershipTier, tierId));

// Why someone on `currentTier` can't move to `tierId`, or null when there's a seat for them.
export async function seatProblem(tierId: string, currentTier: string | null) {
  const tier = tierById(tierId);
  if (!tier || tierId === currentTier) return null;
  if (tier.club && !tierById(currentTier)?.club && (await clubSeatsTaken()) >= CLUB_SEATS) {
    return `All ${CLUB_SEATS} seats in the 700 Club are taken.`;
  }
  if (tier.seats && (await tierSeatsTaken(tier.id)) >= tier.seats) {
    return `All ${tier.seats} ${tier.name} seats are taken.`;
  }
  return null;
}
