// Notifications to people's phones, through Expo's push service. A message's own words are never
// sent, only who wrote. Nothing waits for a notification, and one that fails is only logged.
import "server-only";
import { and, eq, gt, inArray, isNull, lt } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { eventDate } from "@/lib/format";

type Note = { title: string; body: string; path: string };
const SEND = "https://exp.host/--/api/v2/push/send";
const BATCH = 100;

export async function notify(userIds: string[], note: Note): Promise<void> {
  if (!userIds.length) return;
  try {
    const phones = (await db.select({ token: s.pushTokens.token }).from(s.pushTokens).where(inArray(s.pushTokens.userId, userIds))).map((r) => r.token);
    for (let i = 0; i < phones.length; i += BATCH) await send(phones.slice(i, i + BATCH), note);
  } catch (err) {
    console.error("[push] not sent:", err);
  }
}

async function send(phones: string[], { title, body, path }: Note) {
  const res = await fetch(SEND, {
    method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(10_000),
    body: JSON.stringify(phones.map((to) => ({ to, title, body, sound: "default", data: { path } }))),
  });
  if (!res.ok) throw new Error(`Expo answered ${res.status}`);
  const { data } = (await res.json()) as { data?: { status: string; details?: { error?: string } }[] };
  // Phones the app was removed from.
  const gone = phones.filter((_, i) => data?.[i]?.details?.error === "DeviceNotRegistered");
  if (gone.length) await db.delete(s.pushTokens).where(inArray(s.pushTokens.token, gone));
}

const DAY = 86_400_000;

// The day before an event, everyone with a card or a ticket for it hears about it, once.
export async function sendEventReminders(now = Date.now()) {
  const soon = await db.update(s.events).set({ remindedAt: new Date(now) })
    .where(and(isNull(s.events.remindedAt), gt(s.events.startsAt, new Date(now)), lt(s.events.startsAt, new Date(now + DAY))))
    .returning({ id: s.events.id, slug: s.events.slug, title: s.events.title, startsAt: s.events.startsAt });
  for (const e of soon) {
    const guests = await Promise.all([s.registrations, s.tickets].map((t) => db.select({ id: t.userId }).from(t).where(eq(t.eventId, e.id))));
    await notify([...new Set(guests.flat().map((g) => g.id))], { title: e.title, body: `See you ${eventDate(e.startsAt)}.`, path: `/events/${e.slug}` });
  }
}
