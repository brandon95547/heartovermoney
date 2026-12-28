"use server";

// Tickets: buying one (general admission at today's price, or VIP early entry), and claiming a
// partner giveaway's free VIP early entry while it lasts. One ticket per guest per event.
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/dal";
import { beginOrder } from "@/lib/payments/begin";
import { OrderError } from "@/lib/payments/goods";
import { HAS_TICKET, hasTicket, isDuplicate, isEventOver, newTicketCode } from "@/lib/ticket-issue";

export type TicketState = { error?: string; closed?: boolean } | undefined;

export async function buyTicket(_: TicketState, form: FormData): Promise<TicketState> {
  const slug = String(form.get("slug") ?? "");
  const kind = form.get("kind") === "vip_early" ? "vip_early" : "general";
  const user = await getUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/events/${slug}/tickets`)}`);
  const [event] = await db.select({ id: s.events.id }).from(s.events).where(eq(s.events.slug, slug)).limit(1);
  if (!event) return { error: "That event no longer exists." };
  return beginOrder(user, { kind: "ticket", wanted: [{ ticketKind: kind, quantity: 1 }], eventId: event.id });
}

// The giveaway's row is locked while its claims are counted, so two last claims can't both win.
export async function claimGiveaway(_: TicketState, form: FormData): Promise<TicketState> {
  const slug = String(form.get("slug") ?? "");
  const user = await getUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/giveaways/${slug}`)}`);
  let eventSlug = "";
  try {
    const won = await db.transaction(async (tx) => {
      const [g] = await tx.select({ id: s.giveaways.id, eventId: s.giveaways.eventId, cap: s.giveaways.cap, eventSlug: s.events.slug, startsAt: s.events.startsAt })
        .from(s.giveaways).innerJoin(s.events, eq(s.events.id, s.giveaways.eventId))
        .where(eq(s.giveaways.slug, slug)).limit(1).for("update", { of: s.giveaways });
      if (!g) throw new OrderError("This giveaway no longer exists.");
      eventSlug = g.eventSlug;
      if (isEventOver(g.startsAt)) throw new OrderError("This event is over.");
      if (await hasTicket(tx, g.eventId, user.id)) throw new OrderError(HAS_TICKET);
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(s.tickets).where(eq(s.tickets.giveawayId, g.id));
      if (n >= g.cap) return false;
      await tx.insert(s.tickets).values({ eventId: g.eventId, userId: user.id, kind: "vip_early", code: newTicketCode(), giveawayId: g.id });
      return true;
    });
    if (!won) return { closed: true };
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    if (isDuplicate(err)) return { error: HAS_TICKET };
    throw err;
  }
  redirect(`/events/${eventSlug}/tickets?won=1`);
}
