"use server";

// The account: profile, preferences, password and who they follow.
import bcrypt from "bcryptjs";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/dal";
import { deleteAccount } from "@/lib/delete-account";
import { SquareError } from "@/lib/payments/square";
import { postingProblem } from "@/lib/posting-check";
import { createSession, deleteSession } from "@/lib/session";
import { TOO_MANY_TRIES, startTry } from "@/lib/sign-in-limit";

export type AccountState = { error?: string; ok?: string } | undefined;

async function signedIn(next: string) {
  const user = await getUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return user;
}

const Profile = z.object({
  displayName: z.string().trim().min(1, "Enter your name.").max(60),
  tagline: z.string().trim().max(80),
  shipAddress: z.string().trim().max(300),
});

// Settings: name, the line about you and the default shipping address.
export async function updateProfile(_: AccountState, form: FormData): Promise<AccountState> {
  const user = await signedIn("/settings");
  const parsed = Profile.safeParse({ displayName: form.get("displayName"), tagline: form.get("tagline") ?? "", shipAddress: form.get("shipAddress") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { displayName, tagline, shipAddress } = parsed.data;
  if (shipAddress && shipAddress.length < 10) return { error: "Enter the full shipping address, or leave it empty." };
  const crude = postingProblem(displayName, tagline);
  if (crude) return { error: crude };
  await db.update(s.users).set({ displayName, tagline: tagline || null, shipAddress: shipAddress || null }).where(eq(s.users.id, user.id));
  revalidatePath("/settings");
  return { ok: "Saved." };
}

// Settings: notifications (news of drops and events by email) and privacy (the attendee list,
// the scoreboard).
export async function updatePreferences(_: AccountState, form: FormData): Promise<AccountState> {
  const user = await signedIn("/settings");
  await db.update(s.users).set({
    emailUpdates: form.get("emailUpdates") === "on",
    listedAsAttendee: form.get("listedAsAttendee") === "on",
    showOnScoreboard: form.get("showOnScoreboard") === "on",
  }).where(eq(s.users.id, user.id));
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

// Changing the password signs out every other device; this one gets a new session.
export async function changePassword(_: AccountState, form: FormData): Promise<AccountState> {
  const user = await signedIn("/settings");
  const current = String(form.get("current") ?? "");
  const next = String(form.get("password") ?? "");
  if (next.length < 8) return { error: "New passwords need at least 8 characters." };
  const attempt = await startTry(user.email);
  if (!attempt) return { error: TOO_MANY_TRIES };
  const [row] = await db.select({ hash: s.users.passwordHash }).from(s.users).where(eq(s.users.id, user.id)).limit(1);
  if (!row || !(await bcrypt.compare(current, row.hash))) return { error: "Your current password isn't right." };
  await attempt.clear();
  await db.update(s.users).set({ passwordHash: await bcrypt.hash(next, 10), sessionVersion: sql`${s.users.sessionVersion} + 1` }).where(eq(s.users.id, user.id));
  await createSession(user.id);
  return { ok: "Your password is changed. Other devices are signed out." };
}

// Follow an artist, or stop following: their new works lead the Products home.
export async function toggleFollow(form: FormData) {
  const slug = String(form.get("slug") ?? "");
  const user = await signedIn(`/artists/${slug}`);
  const [artist] = await db.select({ id: s.artists.id }).from(s.artists).where(eq(s.artists.slug, slug)).limit(1);
  if (!artist) return;
  const where = and(eq(s.follows.userId, user.id), eq(s.follows.artistId, artist.id));
  const [existing] = await db.select().from(s.follows).where(where).limit(1);
  if (existing) await db.delete(s.follows).where(where);
  else await db.insert(s.follows).values({ userId: user.id, artistId: artist.id }).onConflictDoNothing();
  revalidatePath(`/artists/${slug}`);
  revalidatePath("/");
}

// Settings: delete the account for good. Typing the word is the confirmation; people who came
// through Google or Apple have no password to ask for.
export async function deleteMyAccount(_: AccountState, form: FormData): Promise<AccountState> {
  const user = await signedIn("/settings");
  if (String(form.get("confirm") ?? "").trim().toLowerCase() !== "delete") return { error: "Type DELETE to confirm." };
  if (user.role === "admin") return { error: "Admin accounts can't be deleted here. Ask another admin to change the role first." };
  try {
    await deleteAccount(user.id);
  } catch (err) {
    if (!(err instanceof SquareError)) throw err;
    console.error("[delete account] membership not ended:", err);
    return { error: "We couldn't end your membership just now, so nothing was deleted. Please try again in a few minutes." };
  }
  await deleteSession();
  redirect("/");
}
