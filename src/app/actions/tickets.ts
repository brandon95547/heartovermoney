"use server";

// Tickets: buying one (general admission at today's price, or VIP early entry), and claiming a
// partner giveaway's free VIP early entry while it lasts. One ticket per guest per event. Test
// mode: a bought ticket is recorded as paid straight away.
import { randomInt } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/dal";
import { TICKET_LABEL, type TicketKind, ticketPrice } from "@/lib/tickets";

export type TicketState = { error?: string; closed?: boolean } | undefined;

class TicketError extends Error {}

// "T-7KQ2M9XA": no 0/O or 1/I, so it reads aloud at the door.
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => `T-${Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join("")}`;

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function hasTicket(tx: Tx, eventId: string, userId: string) {
  const [t] = await tx.select({ id: s.tickets.id }).from(s.tickets)
    .where(and(eq(s.tickets.eventId, eventId), eq(s.tickets.userId, userId))).limit(1);
  return !!t;
}

const isOver = (startsAt: Date) => Date.now() > startsAt.getTime() + 86_400_000;

// Two submits at once: the unique rule on (event, guest) turns the second away.
const duplicate = (err: unknown) => (err as { cause?: { code?: string } }).cause?.code === "23505";

export async function buyTicket(_: TicketState, form: FormData): Promise<TicketState> {
  const slug = String(form.get("slug") ?? "");
  const kind = form.get("kind") === "vip_early" ? "vip_early" : "general" satisfies TicketKind;
  const user = await getUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(`/events/${slug}/tickets`)}`);
  const [event] = await db.select().from(s.events).where(eq(s.events.slug, slug)).limit(1);
  if (!event) return { error: "That event no longer exists." };
  if (isOver(event.startsAt)) return { error: "This event is over." };
  const cents = kind === "vip_early" ? event.vipEntryCents : ticketPrice(event.ticketSteps, event.startsAt)?.cents;
  if (cents == null) return { error: "Tickets aren't on sale yet." };
  try {
    await db.transaction(async (tx) => {
      if (await hasTicket(tx, event.id, user.id)) throw new TicketError("You already have a ticket for this event.");
      const [order] = await tx.insert(s.orders).values({
        userId: user.id, kind: "ticket", status: "paid", totalCents: cents, eventId: event.id,
      }).returning({ id: s.orders.id });
      await tx.insert(s.orderItems).values({ orderId: order.id, label: `${TICKET_LABEL[kind]} · ${event.title}`, unitPriceCents: cents });
      await tx.insert(s.tickets).values({ eventId: event.id, userId: user.id, kind, code: newCode(), orderId: order.id });
    });
  } catch (err) {
    if (err instanceof TicketError) return { error: err.message };
    if (duplicate(err)) return { error: "You already have a ticket for this event." };
    throw err;
  }
  revalidatePath(`/events/${slug}`);
  redirect(`/events/${slug}/tickets`);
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
      if (!g) throw new TicketError("This giveaway no longer exists.");
      eventSlug = g.eventSlug;
      if (isOver(g.startsAt)) throw new TicketError("This event is over.");
      if (await hasTicket(tx, g.eventId, user.id)) throw new TicketError("You already have a ticket for this event.");
      const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(s.tickets).where(eq(s.tickets.giveawayId, g.id));
      if (n >= g.cap) return false;
      await tx.insert(s.tickets).values({ eventId: g.eventId, userId: user.id, kind: "vip_early", code: newCode(), giveawayId: g.id });
      return true;
    });
    if (!won) return { closed: true };
  } catch (err) {
    if (err instanceof TicketError) return { error: err.message };
    if (duplicate(err)) return { error: "You already have a ticket for this event." };
    throw err;
  }
  redirect(`/events/${eventSlug}/tickets?won=1`);
}
