// The code that shows an email address is the buyer's own, asked for before a guest checkout
// opens an account under it. Only a hash is stored. A code works once, for 15 minutes, and takes
// five tries. Each new one replaces the last, and only a few go out in an hour.
import "server-only";
import crypto from "node:crypto";
import { and, desc, eq, gt, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { sendMail } from "@/lib/mail";
import { hashToken } from "@/lib/password-reset";

export const CODE_MINUTES = 15;
export const CODE_TRIES = 5;
// Per email, and per address for any email, in an hour; and the wait between two to one email.
export const CODES_PER_EMAIL = 5;
export const CODES_PER_ADDRESS = 20;
const AGAIN_SECONDS = 60;

const HOUR = 3_600_000;
const t = s.emailCodes;
const hash = (email: string, code: string) => hashToken(`${email} ${code}`);

export type CodeSent = "sent" | "just sent" | "too many" | "failed";

export async function sendEmailCode(email: string, address: string): Promise<CodeSent> {
  // Older rows no longer count towards the hour.
  await db.delete(t).where(lt(t.createdAt, new Date(Date.now() - HOUR)));
  const [recent] = await db.select({ id: t.id }).from(t)
    .where(and(eq(t.email, email), gt(t.createdAt, new Date(Date.now() - AGAIN_SECONDS * 1000)))).limit(1);
  if (recent) return "just sent";

  // Recorded before counting, so requests sent all at once are counted too.
  const code = String(crypto.randomInt(1_000_000)).padStart(6, "0");
  const [mine] = await db.insert(t)
    .values({ email, address, codeHash: hash(email, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) })
    .returning({ id: t.id });
  const [n] = await db.select({
    forEmail: sql<number>`count(*) filter (where ${eq(t.email, email)})::int`,
    fromAddress: sql<number>`count(*) filter (where ${eq(t.address, address)})::int`,
  }).from(t);
  if (n.forEmail > CODES_PER_EMAIL || n.fromAddress > CODES_PER_ADDRESS) {
    await db.delete(t).where(eq(t.id, mine.id));
    return "too many";
  }

  try {
    await sendMail({
      to: email,
      subject: "Your Heart Over Money code",
      text: `Your code is ${code}\n\nEnter it on the checkout page to continue. It works for ${CODE_MINUTES} minutes.\n\nIf you didn't ask for this, you can ignore this email.\n\nHeart Over Money`,
    });
  } catch (err) {
    console.error("The checkout code email didn't send:", err);
    await db.delete(t).where(eq(t.id, mine.id));
    return "failed";
  }
  return "sent";
}

// Whether this is the newest code sent to the email. Every try counts, right or wrong.
export async function takeEmailCode(email: string, code: string): Promise<boolean> {
  const newest = db.select({ id: t.id }).from(t).where(eq(t.email, email)).orderBy(desc(t.createdAt)).limit(1);
  const [row] = await db.update(t).set({ tries: sql`${t.tries} + 1` })
    .where(and(eq(t.id, sql`(${newest})`), gt(t.expiresAt, new Date()), lt(t.tries, CODE_TRIES)))
    .returning({ codeHash: t.codeHash });
  if (row?.codeHash !== hash(email, code)) return false;
  // Deleting decides who used it, should the same code arrive twice at once.
  const used = await db.delete(t).where(and(eq(t.email, email), eq(t.codeHash, row.codeHash))).returning({ id: t.id });
  return used.length > 0;
}
