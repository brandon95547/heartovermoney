// Issuing tickets, bought or won in a giveaway: one per guest per event. Server-only.
import "server-only";
import { randomInt } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { type Db, schema as s } from "@/db";

// "T-7KQ2M9XA": no 0/O or 1/I, so it reads aloud at the door.
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newTicketCode = () => `T-${Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("")}`;

export const HAS_TICKET = "You already have a ticket for this event.";

export async function hasTicket(db: Db, eventId: string, userId: string) {
  const [t] = await db.select({ id: s.tickets.id }).from(s.tickets)
    .where(and(eq(s.tickets.eventId, eventId), eq(s.tickets.userId, userId))).limit(1);
  return !!t;
}

export const isEventOver = (startsAt: Date) => Date.now() > startsAt.getTime() + 86_400_000;

// Two at once: the unique rule on (event, guest) turns the second away.
export const isDuplicate = (err: unknown) => (err as { cause?: { code?: string } }).cause?.code === "23505";
