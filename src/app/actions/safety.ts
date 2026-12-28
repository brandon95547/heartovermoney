"use server";

// Keeping people safe: report a photo or a person's messages, and block or unblock a person.
// Reports wait in /admin/reports and are emailed to CONTACT_EMAIL.
import { and, desc, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import { isUuid } from "@/lib/admin-forms";
import { getUser } from "@/lib/dal";
import { sendMail } from "@/lib/mail";
import { REPORT_REASONS, isReportReason, type ReportReason } from "@/lib/report-reasons";
import { siteUrl } from "@/lib/site";

export type SafetyState = { error?: string; ok?: string } | undefined;

const THANKS = "Thank you. We'll look at it within a day.";
const KEPT_MESSAGES = 10;

const personCalled = async (username: string) =>
  (await db.select({ id: s.users.id }).from(s.users).where(and(eq(s.users.username, username), isNull(s.users.deletedAt))).limit(1))[0];

async function tellAdmins(what: string, reason: ReportReason) {
  const to = process.env.CONTACT_EMAIL;
  if (!to) return;
  await sendMail({ to, subject: `Reported: ${what}`, text: `Someone reported ${what} for: ${REPORT_REASONS[reason]}.\n\nSee it and decide here:\n${siteUrl()}/admin/reports` })
    .catch((err) => console.error("[mail] report not sent:", err));
}

// A reported photo leaves the reporter's own wall at once; an admin decides for everyone.
export async function reportPhoto(photoId: string, reason: string): Promise<SafetyState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to report a photo." };
  if (!isUuid(photoId) || !isReportReason(reason)) return { error: "Choose a reason." };
  const [photo] = await db.select({ userId: s.photos.userId }).from(s.photos).where(eq(s.photos.id, photoId)).limit(1);
  if (!photo) return { error: "That photo is already gone." };
  if (photo.userId === user.id) return { error: "This is your own photo." };
  const [made] = await db.insert(s.reports).values({ reporterId: user.id, personId: photo.userId, photoId, reason }).onConflictDoNothing().returning({ id: s.reports.id });
  if (made) await tellAdmins("a photo", reason);
  revalidatePath("/", "layout");
  return { ok: THANKS };
}

// Reports a person for what they wrote to you. Their latest messages are kept with the report,
// since conversations are deleted after an event.
export async function reportPerson(username: string, reason: string): Promise<SafetyState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to report someone." };
  if (!isReportReason(reason)) return { error: "Choose a reason." };
  const person = await personCalled(username);
  if (!person || person.id === user.id) return { error: "That person isn't here anymore." };
  const sent = await db.select({ id: s.messages.id, body: s.messages.body }).from(s.messages)
    .where(and(eq(s.messages.senderId, person.id), eq(s.messages.recipientId, user.id))).orderBy(desc(s.messages.createdAt)).limit(KEPT_MESSAGES);
  // Only someone who wrote to you can be reported here.
  if (!sent.length) return { error: "They haven't written to you. You can block them instead." };
  const [made] = await db.insert(s.reports)
    .values({ reporterId: user.id, personId: person.id, messageId: sent[0].id, messageText: sent.map((m) => m.body).reverse().join("\n"), reason })
    .onConflictDoNothing().returning({ id: s.reports.id });
  if (made) await tellAdmins("messages from a guest", reason);
  return { ok: THANKS };
}

// Neither sees the other's photos or messages from here on (lib/blocks).
export async function blockPerson(username: string): Promise<SafetyState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to block someone." };
  const person = await personCalled(username);
  if (!person || person.id === user.id) return { error: "That person isn't here anymore." };
  await db.insert(s.blocks).values({ userId: user.id, blockedId: person.id }).onConflictDoNothing();
  revalidatePath("/", "layout");
  return { ok: "Blocked." };
}

export async function unblockPerson(form: FormData) {
  const user = await getUser();
  if (!user) redirect("/signin?next=/settings");
  const person = await personCalled(String(form.get("username") ?? ""));
  if (person) await db.delete(s.blocks).where(and(eq(s.blocks.userId, user.id), eq(s.blocks.blockedId, person.id)));
  revalidatePath("/", "layout");
}
