"use server";

// Collector cards: their types (added, redesigned), adding a run of new codes or importing
// printed ones (duplicates are skipped and reported), removing an unclaimed card, marking a
// mailed card sent, and cancelling a registration (its card goes back into the deck).
import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import type { AdminState } from "@/components/admin-form";
import { AdminError, adminActor, audit, slugify } from "@/lib/admin";
import { checked, isUuid, text, whole } from "@/lib/admin-forms";
import { attempt, refreshSite, savePictures } from "@/lib/admin-run";
import { deleteUploads } from "@/lib/uploads";

async function cardType(id: FormDataEntryValue | null) {
  const [type] = isUuid(id) ? await db.select({ id: s.cardTypes.id, name: s.cardTypes.name }).from(s.cardTypes).where(eq(s.cardTypes.id, id)).limit(1) : [];
  return type ?? null;
}

// A card type: its name, its marks, the Joker's game or not, and its design (a picture).
export async function saveCardType(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const name = text(form, "name", 40);
    const corner = text(form, "corner", 12);
    const face = text(form, "face", 4);
    if (!name || !corner || !face) throw new AdminError("Give the card type a name, a corner mark and a stand-in mark.");
    const [image] = await savePictures(form, "image");
    const fields = { name, corner, face, isJoker: checked(form, "isJoker"), ...(image ? { image } : {}) };
    const id = form.get("id");
    if (isUuid(id)) {
      const [type] = await db.update(s.cardTypes).set(fields).where(eq(s.cardTypes.id, id)).returning({ id: s.cardTypes.id });
      if (!type) throw new AdminError("That card type no longer exists.");
      await audit(admin.id, image ? "redesigned the card type" : "edited the card type", name);
      refreshSite();
      return { ok: "Saved." };
    }
    await db.insert(s.cardTypes).values({ ...fields, slug: slugify(name) });
    await audit(admin.id, "added the card type", name);
    refreshSite();
    return { ok: `Added ${name}. Add a run of ${name} cards to a deck below.` };
  });
}

export async function removeCardType(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const type = await cardType(form.get("id"));
    if (!type) throw new AdminError("That card type no longer exists.");
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.cards).where(eq(s.cards.typeId, type.id));
    if (n) throw new AdminError("Some decks have this type of card, so it stays.");
    const [gone] = await db.delete(s.cardTypes).where(eq(s.cardTypes.id, type.id)).returning({ image: s.cardTypes.image });
    await deleteUploads([gone?.image]);
    await audit(admin.id, "removed the card type", type.name);
    refreshSite();
    return { ok: "Removed." };
  });
}

async function eventTitle(eventId: string) {
  const [e] = await db.select({ title: s.events.title }).from(s.events).where(eq(s.events.id, eventId)).limit(1);
  if (!e) throw new AdminError("That event no longer exists.");
  return e.title;
}

// Inserts the cards whose codes are new; returns how many were added and the codes skipped.
async function addCards(eventId: string, cards: { code: string; typeId: string }[]) {
  const codes = cards.map((c) => c.code);
  const taken = new Set((await db.select({ code: s.cards.code }).from(s.cards).where(inArray(s.cards.code, codes))).map((r) => r.code));
  const seen = new Set<string>();
  const fresh = cards.filter((c) => !taken.has(c.code) && !seen.has(c.code) && seen.add(c.code));
  if (fresh.length) await db.insert(s.cards).values(fresh.map((c) => ({ eventId, ...c })));
  return { added: fresh.length, skipped: cards.filter((c) => !fresh.includes(c)).map((c) => c.code) };
}

const report = (added: number, skipped: string[]) =>
  `Added ${added} card${added === 1 ? "" : "s"}.${skipped.length ? ` Skipped ${skipped.length} already in use: ${skipped.slice(0, 8).join(", ")}${skipped.length > 8 ? "…" : ""}.` : ""}`;

// A run of cards with codes PREFIX-0001 on, continuing after the highest number already used.
export async function addCardRun(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const eventId = form.get("eventId");
    const type = await cardType(form.get("typeId"));
    const count = whole(form, "count", 1);
    const prefix = (text(form, "prefix", 10) ?? "HOM").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!isUuid(eventId) || !type || !count || count > 1000 || !prefix) throw new AdminError("Choose the card type and how many (up to 1,000).");
    const title = await eventTitle(eventId);
    const [{ top }] = await db.select({ top: sql<number | null>`max(substring(${s.cards.code} from '[0-9]+$')::int)` })
      .from(s.cards).where(sql`${s.cards.code} ~ ${`^${prefix}-[0-9]+$`}`);
    const start = (top ?? 0) + 1;
    const cards = Array.from({ length: count }, (_, i) => ({ code: `${prefix}-${String(start + i).padStart(4, "0")}`, typeId: type.id }));
    const { added, skipped } = await addCards(eventId, cards);
    await audit(admin.id, `added ${added} ${type.name} cards to`, title, `${cards[0].code} to ${cards.at(-1)!.code}`);
    refreshSite();
    return { ok: report(added, skipped) };
  });
}

// Printed cards: one per line, "CODE, type" (the type's name, e.g. Joker).
export async function importCards(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const eventId = form.get("eventId");
    if (!isUuid(eventId)) throw new AdminError("Choose the event.");
    const lines = (text(form, "codes", 100_000) ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
    if (!lines.length) throw new AdminError("Paste the codes, one per line: CODE, card type.");
    const types = await db.select({ id: s.cardTypes.id, name: s.cardTypes.name, slug: s.cardTypes.slug }).from(s.cardTypes);
    const typeNamed = (v = "") => types.find((t) => [t.name.toLowerCase(), t.slug].includes(v.toLowerCase()));
    if (lines.length > 2000) throw new AdminError("Import up to 2,000 cards at a time.");
    const cards = lines.map((line, i) => {
      const [code, typeName] = line.split(/[,\t;]/).map((x) => x.trim());
      const type = typeNamed(typeName);
      if (!code || !/^[A-Za-z0-9-]{3,40}$/.test(code) || !type) throw new AdminError(`Line ${i + 1} (“${line.slice(0, 40)}”) should be CODE, then one of: ${types.map((t) => t.name).join(", ")}.`);
      return { code: code.toUpperCase(), typeId: type.id };
    });
    const title = await eventTitle(eventId);
    const { added, skipped } = await addCards(eventId, cards);
    await audit(admin.id, `imported ${added} cards to`, title, skipped.length ? `${skipped.length} duplicates skipped` : "");
    refreshSite();
    return { ok: report(added, skipped) };
  });
}

export async function removeCard(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const id = form.get("id");
    if (!isUuid(id)) throw new AdminError("That card no longer exists.");
    const [claimed] = await db.select({ id: s.registrations.id }).from(s.registrations).where(eq(s.registrations.cardId, id)).limit(1);
    if (claimed) throw new AdminError("Someone has registered this card. Cancel the registration first.");
    const [card] = await db.delete(s.cards).where(eq(s.cards.id, id)).returning({ code: s.cards.code });
    await audit(admin.id, "removed the card", card?.code ?? id);
    refreshSite();
    return { ok: "Removed." };
  });
}

export async function markCardMailed(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const id = form.get("registrationId");
    if (!isUuid(id)) throw new AdminError("That registration no longer exists.");
    const [r] = await db.update(s.registrations).set({ shippedAt: new Date() })
      .where(and(eq(s.registrations.id, id), eq(s.registrations.fulfillment, "ship"))).returning({ cardId: s.registrations.cardId });
    if (!r) throw new AdminError("Only a card being mailed can be marked sent.");
    const [card] = await db.select({ code: s.cards.code }).from(s.cards).where(eq(s.cards.id, r.cardId)).limit(1);
    await audit(admin.id, "mailed the card", card?.code ?? "");
    refreshSite();
    return { ok: "Marked mailed." };
  });
}

export async function cancelRegistration(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const id = form.get("registrationId");
    const reason = text(form, "reason", 300);
    if (!isUuid(id)) throw new AdminError("That registration no longer exists.");
    const [r] = await db.select({ cardId: s.registrations.cardId, eventId: s.registrations.eventId, userId: s.registrations.userId, checkedInAt: s.registrations.checkedInAt })
      .from(s.registrations).where(eq(s.registrations.id, id)).limit(1);
    if (!r) throw new AdminError("That registration no longer exists.");
    if (r.checkedInAt) throw new AdminError("This card was already handed over at the door.");
    const [[card], [user]] = await Promise.all([
      db.select({ code: s.cards.code }).from(s.cards).where(eq(s.cards.id, r.cardId)).limit(1),
      db.select({ username: s.users.username }).from(s.users).where(eq(s.users.id, r.userId)).limit(1),
    ]);
    await db.transaction(async (tx) => {
      await tx.delete(s.registrations).where(eq(s.registrations.id, id));
      // Their Joker clock goes too, so if they register again it's a fresh draw.
      await tx.delete(s.jokerTimers).where(and(eq(s.jokerTimers.eventId, r.eventId), eq(s.jokerTimers.userId, r.userId)));
    });
    await audit(admin.id, "cancelled the registration of", `@${user?.username} (${card?.code})`, reason ?? "");
    refreshSite();
    return { ok: `Cancelled. ${card?.code} is back in the deck.` };
  });
}
