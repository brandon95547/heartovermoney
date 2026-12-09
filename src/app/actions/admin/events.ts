"use server";

// Events: their details, terms, sponsors and documents; the food vendors and their menus.
import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import type { AdminState } from "@/components/admin-form";
import { AdminError, accountFrom, adminActor, audit, slugify } from "@/lib/admin";
import { cents, isUuid, text, whole } from "@/lib/admin-forms";
import { attempt, refreshSite } from "@/lib/admin-run";
import { fromEasternInput } from "@/lib/eastern";
import { parseSteps } from "@/lib/tickets";

// "Name | https://…" per line; a document without an address shows as "shared soon".
function documents(v: string | null) {
  return (v ?? "").split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
    const [name, address = ""] = line.split("|").map((x) => x.trim());
    if (address && !/^(https?:\/\/|\/)/.test(address)) throw new AdminError(`The address for “${name}” must start with https:// or /.`);
    return { name: name.slice(0, 120), url: address };
  });
}

const percent = (n: number | null): n is number => n != null && n <= 100;

export async function saveEvent(_: AdminState, form: FormData): Promise<AdminState> {
  let createdId: string | null = null;
  const result = await attempt(async () => {
    const admin = await adminActor();
    const title = text(form, "title", 120);
    const cityId = form.get("cityId");
    const startsAt = fromEasternInput(form.get("startsAt"));
    const venue = text(form, "venue", 120);
    const description = text(form, "description", 4000);
    const costCents = cents(form, "cost");
    const charityName = text(form, "charityName", 120);
    const artCharityPercent = whole(form, "artCharityPercent", 0);
    const auctionCharityPercent = whole(form, "auctionCharityPercent", 0);
    const hostName = text(form, "hostName", 120);
    const ticketSteps = parseSteps(text(form, "ticketSteps", 600) ?? "");
    const vipEntryCents = cents(form, "vipEntry");
    if (!ticketSteps?.length || vipEntryCents == null) throw new AdminError("Set the ticket prices (one per line: days before the event | price) and the VIP early entry price.");
    if (!title || !isUuid(cityId) || !startsAt || !venue || !description || costCents == null || !charityName || !percent(artCharityPercent) || !percent(auctionCharityPercent) || !hostName) {
      throw new AdminError("Fill in the title, city, start, venue, description, cost goal, charity, its shares (0–100%) and host.");
    }
    const slug = slugify(text(form, "slug", 60) ?? `${title}-${startsAt.getFullYear()}`);
    const sponsors = (text(form, "sponsors", 2000) ?? "").split("\n").map((l) => l.trim()).filter(Boolean).map((name) => ({ name: name.slice(0, 80) }));
    const fields = {
      title, slug, cityId, startsAt, venue, description, costCents, charityName, artCharityPercent, auctionCharityPercent, hostName, sponsors, ticketSteps, vipEntryCents,
      documents: documents(text(form, "documents", 4000)), terms: text(form, "terms", 6000) ?? "",
    };
    const id = form.get("id");
    if (isUuid(id)) {
      await db.update(s.events).set(fields).where(eq(s.events.id, id));
      await audit(admin.id, "edited the event", title);
      refreshSite();
      return { ok: "Saved." };
    }
    const [row] = await db.insert(s.events).values(fields).returning({ id: s.events.id });
    await audit(admin.id, "added the event", title);
    refreshSite();
    createdId = row.id;
    return { ok: "Added." };
  });
  if (createdId) redirect(`/admin/events/${createdId}`);
  return result;
}

// An event can be deleted only before anything has happened at it.
export async function deleteEvent(_: AdminState, form: FormData): Promise<AdminState> {
  const result = await attempt(async () => {
    const admin = await adminActor();
    const id = form.get("id");
    if (!isUuid(id)) throw new AdminError("That event no longer exists.");
    const used = await Promise.all([s.orders, s.cards, s.lots, s.photos, s.tickets, s.giveaways].map((table) =>
      db.select({ n: sql<number>`count(*)::int` }).from(table).where(eq(table.eventId, id))));
    if (used.some(([{ n }]) => n)) throw new AdminError("This event has cards, lots, photos or sales, so it stays on record.");
    const [event] = await db.select({ title: s.events.title }).from(s.events).where(eq(s.events.id, id)).limit(1);
    await db.delete(s.menuItems).where(eq(s.menuItems.eventId, id));
    await db.delete(s.vendors).where(eq(s.vendors.eventId, id));
    await db.delete(s.events).where(eq(s.events.id, id));
    await audit(admin.id, "deleted the event", event?.title ?? id);
    refreshSite();
    return { ok: "Deleted." };
  });
  if (result?.ok) redirect("/admin/events");
  return result;
}

export async function addMenuItem(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const eventId = form.get("eventId");
    const name = text(form, "name", 80);
    const category = text(form, "category", 40) ?? "Food";
    const priceCents = cents(form, "price");
    const vendorId = isUuid(form.get("vendorId")) ? String(form.get("vendorId")) : null;
    if (!isUuid(eventId) || !name || priceCents == null) throw new AdminError("Give the item a name and a price.");
    if (vendorId) {
      const [vendor] = await db.select({ id: s.vendors.id }).from(s.vendors).where(and(eq(s.vendors.id, vendorId), eq(s.vendors.eventId, eventId))).limit(1);
      if (!vendor) throw new AdminError("That vendor is no longer at this event.");
    }
    await db.insert(s.menuItems).values({ eventId, vendorId, name, category, priceCents });
    await audit(admin.id, "added to the menu", name);
    refreshSite();
    return { ok: `Added ${name}.` };
  });
}

// A menu item someone has ordered stays (their order points to it); it can be renamed instead.
export async function removeMenuItem(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const id = form.get("id");
    if (!isUuid(id)) throw new AdminError("That item no longer exists.");
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.orderItems).where(eq(s.orderItems.menuItemId, id));
    if (n) throw new AdminError("Someone has ordered this, so it stays on the order record.");
    const [item] = await db.delete(s.menuItems).where(and(eq(s.menuItems.id, id))).returning({ name: s.menuItems.name });
    await audit(admin.id, "took off the menu", item?.name ?? id);
    refreshSite();
    return { ok: "Removed." };
  });
}

// A food vendor at the event: added with its name (and its own account, when it has one), or renamed.
export async function saveVendor(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const name = text(form, "name", 80);
    if (!name) throw new AdminError("Enter the vendor's name.");
    const userId = await accountFrom(form, "account");
    const id = form.get("id");
    if (isUuid(id)) {
      const [vendor] = await db.update(s.vendors).set({ name, userId }).where(eq(s.vendors.id, id)).returning({ id: s.vendors.id });
      if (!vendor) throw new AdminError("That vendor is no longer at this event.");
      await audit(admin.id, "edited the vendor", name);
      refreshSite();
      return { ok: "Saved." };
    }
    const eventId = form.get("eventId");
    if (!isUuid(eventId)) throw new AdminError("That event no longer exists.");
    await db.insert(s.vendors).values({ eventId, name, userId });
    await audit(admin.id, "added the vendor", name);
    refreshSite();
    return { ok: `Added ${name}. Add their menu below.` };
  });
}

// Only a vendor with nothing on its menu can go; take its items off first.
export async function removeVendor(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const id = form.get("id");
    if (!isUuid(id)) throw new AdminError("That vendor no longer exists.");
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.menuItems).where(eq(s.menuItems.vendorId, id));
    if (n) throw new AdminError("Take their items off the menu first.");
    const [vendor] = await db.delete(s.vendors).where(eq(s.vendors.id, id)).returning({ name: s.vendors.name });
    await audit(admin.id, "removed the vendor", vendor?.name ?? id);
    refreshSite();
    return { ok: "Removed." };
  });
}

// A partner giveaway: its partner and how many free VIP early entries it gives (raised or
// lowered later; never below what's already claimed).
export async function saveGiveaway(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const partner = text(form, "partner", 80);
    const cap = whole(form, "cap", 1);
    if (!partner || !cap || cap > 5000) throw new AdminError("Name the partner and how many free entries (1 to 5,000).");
    const id = form.get("id");
    if (isUuid(id)) {
      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.tickets).where(eq(s.tickets.giveawayId, id));
      if (cap < n) throw new AdminError(`${n} are already claimed, so it can't give fewer.`);
      await db.update(s.giveaways).set({ partner, cap }).where(eq(s.giveaways.id, id));
      await audit(admin.id, "edited the giveaway", partner, `${cap} entries`);
      refreshSite();
      return { ok: "Saved." };
    }
    const eventId = form.get("eventId");
    if (!isUuid(eventId)) throw new AdminError("That event no longer exists.");
    const slug = slugify(text(form, "slug", 60) ?? partner);
    await db.insert(s.giveaways).values({ eventId, partner, cap, slug });
    await audit(admin.id, "added the giveaway", partner, `${cap} entries`);
    refreshSite();
    return { ok: `Added. Print the link on ${partner}'s cards.` };
  });
}
