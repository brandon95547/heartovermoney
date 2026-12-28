// Blocking and reporting, as they decide what a person sees: a block works both ways, and a
// photo somebody reported is gone for them at once, before anyone has looked at it.
import "server-only";
import { type SQL, eq, sql } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema as s } from "@/db";

export const notBlocked = (me: string, other: unknown) => sql<boolean>`not exists (
  select 1 from blocks b where (b.user_id = ${me} and b.blocked_id = ${other}) or (b.user_id = ${other} and b.blocked_id = ${me}))`;

// Conditions for a query over photos, for the person looking (none for a signed-out visitor).
export const photosFor = (viewerId?: string): SQL[] => viewerId ? [
  notBlocked(viewerId, s.photos.userId),
  sql`not exists (select 1 from reports r where r.reporter_id = ${viewerId} and r.photo_id = ${s.photos.id})`,
] : [];

export async function listBlocked(userId: string) {
  await connection();
  return db.select({ username: s.users.username, displayName: s.users.displayName }).from(s.blocks)
    .innerJoin(s.users, eq(s.users.id, s.blocks.blockedId)).where(eq(s.blocks.userId, userId)).orderBy(s.users.displayName);
}
