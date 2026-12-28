"use server";

// The app's phone, for notifications: kept while its owner is signed in there.
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/dal";

const isPhone = (token: string) => /^Expo(nent)?PushToken\[[\w-]{1,100}\]$/.test(token);

export async function addPhone(token: string) {
  const user = await getUser();
  if (!user || !isPhone(token)) return;
  // A phone belongs to whoever signed in on it last.
  await db.insert(s.pushTokens).values({ token, userId: user.id }).onConflictDoUpdate({ target: s.pushTokens.token, set: { userId: user.id } });
}

export async function removePhone(token: string) {
  if (isPhone(token)) await db.delete(s.pushTokens).where(eq(s.pushTokens.token, token));
}
