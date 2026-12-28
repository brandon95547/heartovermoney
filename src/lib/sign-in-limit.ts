// The limit on wrong passwords. Every try is recorded before the password is checked, so tries
// sent all at once are counted too, and a right password clears that person's own.
import "server-only";
import { headers } from "next/headers";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

const WINDOW_MINUTES = 15;
// Per email from one address, per email from anywhere, and per address for any email. The
// second is high, so that somebody else's guesses don't easily lock a person out.
const MAX_HERE = 8;
const MAX_FOR_EMAIL = 50;
const MAX_FROM_ADDRESS = 40;

export const TOO_MANY_TRIES = `Too many tries. Wait ${WINDOW_MINUTES} minutes, or use "Forgot details?" to set a new password.`;

const windowStart = () => new Date(Date.now() - WINDOW_MINUTES * 60_000);

// Records a try. Null when this person has to wait; otherwise call `clear` once the password
// proves right.
export async function startTry(rawEmail: string): Promise<{ clear: () => Promise<void> } | null> {
  const email = rawEmail.slice(0, 254);
  // nginx sets X-Real-IP itself, so a visitor can't choose it. X-Forwarded-For they could.
  const address = (await headers()).get("x-real-ip") ?? "local";
  const t = s.signInTries;
  await db.delete(t).where(lt(t.at, windowStart()));
  const [mine] = await db.insert(t).values({ email, address }).returning({ id: t.id });
  const [n] = await db.select({
    here: sql<number>`count(*) filter (where ${and(eq(t.email, email), eq(t.address, address))})::int`,
    forEmail: sql<number>`count(*) filter (where ${eq(t.email, email)})::int`,
    fromAddress: sql<number>`count(*) filter (where ${eq(t.address, address)})::int`,
  }).from(t).where(gt(t.at, windowStart()));
  if (n.here > MAX_HERE || n.forEmail > MAX_FOR_EMAIL || n.fromAddress > MAX_FROM_ADDRESS) {
    // A refused try doesn't count, so the wait ends 15 minutes after the last real one.
    await db.delete(t).where(eq(t.id, mine.id));
    return null;
  }
  return { clear: async () => { await db.delete(t).where(and(eq(t.email, email), eq(t.address, address))); } };
}

// Setting a new password by email proves whose account it is, so the wait ends everywhere.
export const clearTries = (email: string) => db.delete(s.signInTries).where(eq(s.signInTries.email, email));
