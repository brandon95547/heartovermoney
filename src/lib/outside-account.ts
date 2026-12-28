// The account of someone Google or Apple vouches for: the one with that verified email, or a new
// one (username from the email, name from the provider). Apple also gives its own id, which finds
// the account again when the email there changes.
import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { newUsername } from "@/lib/usernames";

export async function accountFor(person: { email: string; name: string; appleId?: string }): Promise<string> {
  const { email, name, appleId } = person;
  if (appleId) {
    const [known] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.appleId, appleId)).limit(1);
    if (known) return known.id;
  }
  const [existing] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email)).limit(1);
  if (existing) {
    if (appleId) await db.update(s.users).set({ appleId }).where(eq(s.users.id, existing.id));
    return existing.id;
  }
  const username = await newUsername(email);
  // No password of its own: "Forgot details?" sets one if they ever want one.
  const [created] = await db.insert(s.users).values({
    email, username, displayName: name || username, appleId,
    passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
  }).returning({ id: s.users.id });
  return created.id;
}
