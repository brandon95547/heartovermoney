// What each kind of order sells: whether this buyer may have it and at what price today (asked
// when they choose it, and again when they pay), and handing it over once it's paid for.
// Server-only.
import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { type Db, type Tx, schema as s } from "@/db";
import { isHidden } from "@/lib/auctions";
import { certificateCode } from "@/lib/certificates";
import { VIP_FROM, needsVip } from "@/lib/membership";
import { HAS_TICKET, hasTicket, isDuplicate, isEventOver, newTicketCode } from "@/lib/ticket-issue";
import { TICKET_LABEL, type TicketKind, ticketPrice } from "@/lib/tickets";

// A reason the buyer is shown.
export class OrderError extends Error {}

export type Buyer = { id: string; email: string; isVip: boolean };
export type Wanted = { quantity: number; artworkId?: string | null; lotId?: string | null; menuItemId?: string | null; ticketKind?: TicketKind | null };
export type Priced = { label: string; cents: number };
type Order = { id: string; eventId: string | null };

type Goods = {
  // One price per wanted line, in the same order. `lock` holds what's counted until the
  // transaction ends, so two buyers can't both take the last one.
  price(db: Db, eventId: string | null, wanted: Wanted[], buyer: Buyer, lock: boolean): Promise<Priced[]>;
  handOver(tx: Tx, order: Order, wanted: Wanted[], buyer: Buyer): Promise<void>;
};

const VIP_ONLY = `Art is for VIP members. Become a VIP from ${VIP_FROM} a month.`;
// Before a drop's release date, VIPs buy it early (the Collector Club's early access).
const EARLY_ACCESS_ONLY = "This drop isn't released yet. VIP members can buy it early.";
// Buy Now before the event is an early deal for VIPs (development overview page 6).
const EARLY_VIP_ONLY = `Buy Now before the event is an early deal for VIP members. Become a VIP from ${VIP_FROM} a month.`;

const editionsMade = async (db: Db, artworkId: string) => db.$count(s.editions, eq(s.editions.artworkId, artworkId));

const art: Goods = {
  async price(db, _event, wanted, buyer, lock) {
    const ids = wanted.map((w) => w.artworkId!);
    // Always locked in the same order, so two carts holding the same pieces can't block each other.
    const query = db.select().from(s.artworks).where(inArray(s.artworks.id, ids)).orderBy(asc(s.artworks.id));
    const pieces = await (lock ? query.for("update") : query);
    const now = new Date();
    return Promise.all(wanted.map(async (w) => {
      const piece = pieces.find((p) => p.id === w.artworkId);
      if (!piece) throw new OrderError("A piece in your cart is no longer for sale.");
      if (!buyer.isVip && needsVip(piece.kind)) throw new OrderError(VIP_ONLY);
      if (!buyer.isVip && piece.releasesAt && piece.releasesAt > now) throw new OrderError(EARLY_ACCESS_ONLY);
      const left = piece.editionSize - await editionsMade(db, piece.id);
      if (left <= 0) throw new OrderError(`"${piece.title}" is sold out.`);
      if (w.quantity > left) throw new OrderError(`Only ${left} of "${piece.title}" ${left === 1 ? "is" : "are"} left.`);
      return { label: piece.title, cents: piece.priceCents };
    }));
  },
  async handOver(tx, order, wanted, buyer) {
    for (const w of wanted) {
      const [piece] = await tx.select({
        id: s.artworks.id, title: s.artworks.title, editionSize: s.artworks.editionSize, prefix: s.artworks.certificatePrefix,
        city: s.cities.name, state: s.cities.state,
      }).from(s.artworks).innerJoin(s.cities, eq(s.cities.id, s.artworks.cityId)).where(eq(s.artworks.id, w.artworkId!)).limit(1);
      const made = await editionsMade(tx, piece.id);
      const issuedAt = new Date();
      for (let number = made + 1; number <= made + w.quantity; number++) {
        const [edition] = await tx.insert(s.editions).values({
          artworkId: piece.id, number, ownerId: buyer.id, orderId: order.id, issuedAt,
          certificateCode: certificateCode({ title: piece.title, number, editionSize: piece.editionSize, city: piece.city, state: piece.state, issuedAt, artistPrefix: piece.prefix }),
        }).returning({ id: s.editions.id });
        // The first line of the piece's ownership record.
        await tx.insert(s.provenance).values({ editionId: edition.id, kind: "issued", toUserId: buyer.id, at: issuedAt });
      }
    }
    await tx.delete(s.cartItems).where(and(eq(s.cartItems.userId, buyer.id), inArray(s.cartItems.artworkId, wanted.map((w) => w.artworkId!))));
  },
};

// Buy Now. An auction's winner owes an agreed price instead, and the lot is already theirs.
const lot: Goods = {
  async price(db, _event, wanted, buyer, lock) {
    if (!buyer.isVip) throw new OrderError(EARLY_VIP_ONLY);
    const now = new Date();
    return Promise.all(wanted.map(async (w) => {
      const query = db.select().from(s.lots).where(eq(s.lots.id, w.lotId!)).limit(1);
      const [l] = await (lock ? query.for("update") : query);
      if (l?.status === "sold") throw new OrderError("This lot has just been sold.");
      if (!l || l.status !== "open" || !l.buyNowCents || isHidden(l, now)) throw new OrderError("This lot can't be bought outright.");
      if (now >= l.auctionStartsAt) throw new OrderError("The live auction has started. Place a bid instead.");
      return { label: l.title, cents: l.buyNowCents };
    }));
  },
  async handOver(tx, _order, wanted, buyer) {
    for (const w of wanted) {
      await tx.update(s.lots).set({ status: "sold", buyerId: buyer.id, soldCents: s.lots.buyNowCents }).where(eq(s.lots.id, w.lotId!));
    }
  },
};

const ticket: Goods = {
  async price(db, eventId, wanted, buyer) {
    const [event] = await db.select().from(s.events).where(eq(s.events.id, eventId!)).limit(1);
    if (!event) throw new OrderError("That event no longer exists.");
    if (isEventOver(event.startsAt)) throw new OrderError("This event is over.");
    if (await hasTicket(db, event.id, buyer.id)) throw new OrderError(HAS_TICKET);
    return wanted.map((w) => {
      const kind = w.ticketKind!;
      const cents = kind === "vip_early" ? event.vipEntryCents : ticketPrice(event.ticketSteps, event.startsAt)?.cents;
      if (cents == null) throw new OrderError("Tickets aren't on sale yet.");
      return { label: `${TICKET_LABEL[kind]} · ${event.title}`, cents };
    });
  },
  async handOver(tx, order, wanted, buyer) {
    try {
      await tx.insert(s.tickets).values({ eventId: order.eventId!, userId: buyer.id, kind: wanted[0].ticketKind!, code: newTicketCode(), orderId: order.id });
    } catch (err) {
      if (isDuplicate(err)) throw new OrderError(HAS_TICKET);
      throw err;
    }
  },
};

const food: Goods = {
  async price(db, eventId, wanted) {
    const items = await db.select().from(s.menuItems)
      .where(and(eq(s.menuItems.eventId, eventId!), inArray(s.menuItems.id, wanted.map((w) => w.menuItemId!))));
    return wanted.map((w) => {
      const item = items.find((i) => i.id === w.menuItemId);
      if (!item) throw new OrderError("Something you chose is no longer on the menu.");
      return { label: item.name, cents: item.priceCents };
    });
  },
  async handOver() {},
};

export const GOODS = { art, lot, ticket, food };
export type GoodsKind = keyof typeof GOODS;

// Takes back what an order handed over: its numbered pieces are retired, its ticket is cancelled
// and its auction lot goes back up. The order itself is the caller's to change.
export async function takeBack(tx: Tx, orderId: string, note: string) {
  await tx.update(s.editions).set({ status: "void", statusNote: note }).where(eq(s.editions.orderId, orderId));
  await tx.delete(s.tickets).where(eq(s.tickets.orderId, orderId));
  await tx.update(s.lots).set({ status: "open", buyerId: null, soldCents: null })
    .where(inArray(s.lots.id, tx.select({ id: sql<string>`${s.orderItems.lotId}` }).from(s.orderItems)
      .where(and(eq(s.orderItems.orderId, orderId), sql`${s.orderItems.lotId} is not null`))));
}
