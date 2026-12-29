// Read queries for pages. Server-only. Each starts with `connection()`: these reads are per
// request (stock, bids and sales change constantly), so they never run while the build
// prerenders pages, and the site builds without a database. The single-item reads are wrapped in
// cache(), so a page and its title share one read.
import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { and, asc, desc, eq, getTableColumns, gt, ilike, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { contains } from "@/lib/like";
import { db, schema as s } from "@/db";
import { photosFor } from "@/lib/blocks";
import { isUuid } from "@/lib/admin-forms";
import type { TierId } from "@/lib/membership";
import { PLACED } from "@/lib/payments/placed";
import { clubSeatsTaken as seatsTaken, tierSeatsTaken as tierTaken } from "@/lib/membership-seats";

const soldCount = sql<number>`(select count(*)::int from ${s.editions} where ${s.editions.artworkId} = ${s.artworks.id})`;
// The match goes through eq(): in a query on one table, Drizzle drops the table name from columns
// written straight into the sql, and `lots.id` would then be read as the bid's own id.
const lotBids = sql`from ${s.bids} where ${eq(s.bids.lotId, s.lots.id)}`;
const topBid = sql<number | null>`(select max(${s.bids.amountCents}) ${lotBids})`;
const bidCount = sql<number>`(select count(*)::int ${lotBids})`;

const artworkCard = {
  id: s.artworks.id, slug: s.artworks.slug, title: s.artworks.title, kind: s.artworks.kind,
  priceCents: s.artworks.priceCents, editionSize: s.artworks.editionSize, images: s.artworks.images,
  artistName: s.artists.name, artistSlug: s.artists.slug, cityName: s.cities.name, citySlug: s.cities.slug,
  sold: soldCount,
};
export type ArtworkCard = Awaited<ReturnType<typeof listArtworks>>[number];

export async function listArtworks(opts: { followedBy?: string; citySlug?: string; artistSlug?: string; limit?: number } = {}) {
  await connection();
  const q = db.select(artworkCard).from(s.artworks)
    .innerJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
    .innerJoin(s.cities, eq(s.cities.id, s.artworks.cityId))
    .$dynamic();
  const where = [];
  if (opts.followedBy) {
    where.push(inArray(s.artworks.artistId,
      db.select({ id: s.follows.artistId }).from(s.follows).where(eq(s.follows.userId, opts.followedBy))));
  }
  if (opts.citySlug) where.push(eq(s.cities.slug, opts.citySlug));
  if (opts.artistSlug) where.push(eq(s.artists.slug, opts.artistSlug));
  if (where.length) q.where(and(...where));
  return q.orderBy(desc(s.artworks.createdAt), asc(s.artworks.title)).limit(opts.limit ?? 50);
}

export const getArtwork = cache(async (slug: string) => {
  await connection();
  const [row] = await db.select({
    ...artworkCard, description: s.artworks.description, artistBio: s.artists.bio, cityState: s.cities.state,
    releasesAt: s.artworks.releasesAt,
  }).from(s.artworks)
    .innerJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
    .innerJoin(s.cities, eq(s.cities.id, s.artworks.cityId))
    .where(eq(s.artworks.slug, slug)).limit(1);
  return row ?? null;
});

const lotCard = {
  id: s.lots.id, title: s.lots.title, maker: s.lots.maker, images: s.lots.images, status: s.lots.status,
  quantityLabel: s.lots.quantityLabel, retailValueCents: s.lots.retailValueCents, buyNowCents: s.lots.buyNowCents,
  startingBidCents: s.lots.startingBidCents, auctionStartsAt: s.lots.auctionStartsAt, auctionEndsAt: s.lots.auctionEndsAt,
  vipUntil: s.lots.vipUntil, isArt: s.lots.isArt, soldCents: s.lots.soldCents, topBidCents: topBid, bidCount,
};

// A lot is on the site from its listing time (at once when it has none).
const listed = sql`(${s.lots.listedAt} is null or ${s.lots.listedAt} <= now())`;

// Lots that can still be won, the soonest to end first. A lot stays "open" after its end time
// until it is settled, so the time is checked too.
export async function listOpenLots(limit = 10) {
  await connection();
  return db.select(lotCard).from(s.lots)
    .where(and(eq(s.lots.status, "open"), gt(s.lots.auctionEndsAt, new Date()), listed))
    .orderBy(asc(s.lots.auctionEndsAt)).limit(limit);
}

// Every lot, for the Auctions page: live ones first, then the ones still to come, then the closed.
export async function listLots() {
  await connection();
  return db.select({ ...lotCard, eventSlug: s.events.slug, eventTitle: s.events.title, cityName: s.cities.name })
    .from(s.lots).innerJoin(s.events, eq(s.events.id, s.lots.eventId)).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(listed).orderBy(asc(s.lots.auctionEndsAt));
}

export const getLot = cache(async (id: string) => {
  await connection();
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await db.select({
    ...lotCard, description: s.lots.description, eventId: s.events.id, eventSlug: s.events.slug,
    eventTitle: s.events.title, eventStartsAt: s.events.startsAt, hostName: s.events.hostName,
    cityName: s.cities.name, cityState: s.cities.state,
  }).from(s.lots)
    .innerJoin(s.events, eq(s.events.id, s.lots.eventId))
    .innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(and(eq(s.lots.id, id), listed)).limit(1);
  return row ?? null;
});

export const getEvent = cache(async (slug: string) => {
  await connection();
  const [ev] = await db.select({
    event: s.events, cityName: s.cities.name, cityState: s.cities.state, citySlug: s.cities.slug,
  }).from(s.events).innerJoin(s.cities, eq(s.cities.id, s.events.cityId)).where(eq(s.events.slug, slug)).limit(1);
  return ev ?? null;
});

// The event being promoted: the next to start, or the one on now (for a day after it starts).
// One event runs at a time.
export async function getNextEvent() {
  await connection();
  const since = new Date(new Date().getTime() - 86_400_000);
  const [ev] = await db.select({
    id: s.events.id, slug: s.events.slug, title: s.events.title, startsAt: s.events.startsAt, terms: s.events.terms,
    cityName: s.cities.name, cityState: s.cities.state,
  }).from(s.events).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(gt(s.events.startsAt, since)).orderBy(asc(s.events.startsAt)).limit(1);
  return ev ?? null;
}

const cardType = {
  id: s.cardTypes.id, name: s.cardTypes.name, corner: s.cardTypes.corner, face: s.cardTypes.face,
  image: s.cardTypes.image, isJoker: s.cardTypes.isJoker,
};

const unclaimed = sql`not exists (select 1 from ${s.registrations} where ${s.registrations.cardId} = ${s.cards.id})`;

// The cards a guest can pick from: up to three types that still have cards left, the most
// plentiful first, so the choice changes as the deck runs down.
export async function listCardOptions(eventId: string) {
  await connection();
  return db.select({ type: cardType, left: sql<number>`count(*)::int` }).from(s.cards)
    .innerJoin(s.cardTypes, eq(s.cardTypes.id, s.cards.typeId))
    .where(and(eq(s.cards.eventId, eventId), unclaimed))
    .groupBy(s.cardTypes.id).orderBy(desc(sql`count(*)`)).limit(3);
}

// Someone's own highest bid on each lot they have bid on.
export async function myTopBids(userId: string): Promise<Map<string, number>> {
  await connection();
  const rows = await db.select({ lotId: s.bids.lotId, cents: sql<number>`max(${s.bids.amountCents})::int` })
    .from(s.bids).where(eq(s.bids.userId, userId)).groupBy(s.bids.lotId);
  return new Map(rows.map((r) => [r.lotId, r.cents]));
}

// My Cards: every collector card someone has claimed, with its event and where it stands.
export async function listMyCards(userId: string) {
  await connection();
  return db.select({
    code: s.cards.code, type: cardType, jokerChoice: s.registrations.jokerChoice,
    fulfillment: s.registrations.fulfillment, shipAddress: s.registrations.shipAddress,
    checkedInAt: s.registrations.checkedInAt, registeredAt: s.registrations.createdAt,
    eventSlug: s.events.slug, eventTitle: s.events.title, eventStartsAt: s.events.startsAt, venue: s.events.venue,
    cityName: s.cities.name, cityState: s.cities.state,
  }).from(s.registrations)
    .innerJoin(s.cards, eq(s.cards.id, s.registrations.cardId))
    .innerJoin(s.cardTypes, eq(s.cardTypes.id, s.cards.typeId))
    .innerJoin(s.events, eq(s.events.id, s.registrations.eventId))
    .innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(eq(s.registrations.userId, userId)).orderBy(desc(s.events.startsAt));
}

// A card at the door: who registered it, for which event, and whether it was handed over yet.
export async function getCheckIn(code: string) {
  await connection();
  const [row] = await db.select({
    registrationId: s.registrations.id, code: s.cards.code, type: cardType,
    jokerChoice: s.registrations.jokerChoice, fulfillment: s.registrations.fulfillment,
    checkedInAt: s.registrations.checkedInAt,
    displayName: s.users.displayName, username: s.users.username,
    eventTitle: s.events.title, eventStartsAt: s.events.startsAt, cityName: s.cities.name,
  }).from(s.cards)
    .innerJoin(s.cardTypes, eq(s.cardTypes.id, s.cards.typeId))
    .innerJoin(s.registrations, eq(s.registrations.cardId, s.cards.id))
    .innerJoin(s.users, eq(s.users.id, s.registrations.userId))
    .innerJoin(s.events, eq(s.events.id, s.cards.eventId))
    .innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(eq(s.cards.code, code.trim().toUpperCase())).limit(1);
  return row ?? null;
}

const ticketFields = {
  code: s.tickets.code, kind: s.tickets.kind, checkedInAt: s.tickets.checkedInAt, fromGiveaway: sql<boolean>`${s.tickets.giveawayId} is not null`,
};

// A guest's ticket to an event, if they have one.
export async function getTicket(eventId: string, userId: string) {
  await connection();
  const [t] = await db.select(ticketFields).from(s.tickets)
    .where(and(eq(s.tickets.eventId, eventId), eq(s.tickets.userId, userId))).limit(1);
  return t ?? null;
}

// My cards: every ticket someone holds, with its event.
export async function listMyTickets(userId: string) {
  await connection();
  return db.select({
    ...ticketFields, eventSlug: s.events.slug, eventTitle: s.events.title, eventStartsAt: s.events.startsAt, venue: s.events.venue, cityName: s.cities.name,
  }).from(s.tickets).innerJoin(s.events, eq(s.events.id, s.tickets.eventId)).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(eq(s.tickets.userId, userId)).orderBy(desc(s.events.startsAt));
}

// A ticket at the door: whose it is, for which event, and whether they're in yet.
export async function getTicketCheckIn(code: string) {
  await connection();
  const [row] = await db.select({
    ...ticketFields, displayName: s.users.displayName, username: s.users.username,
    eventTitle: s.events.title, eventStartsAt: s.events.startsAt, cityName: s.cities.name,
  }).from(s.tickets).innerJoin(s.users, eq(s.users.id, s.tickets.userId))
    .innerJoin(s.events, eq(s.events.id, s.tickets.eventId)).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(eq(s.tickets.code, code.trim().toUpperCase())).limit(1);
  return row ?? null;
}

// A partner's giveaway, with how many of its free VIP early entries are claimed.
export async function getGiveaway(slug: string) {
  await connection();
  const [row] = await db.select({
    id: s.giveaways.id, partner: s.giveaways.partner, cap: s.giveaways.cap,
    claimed: sql<number>`(select count(*)::int from ${s.tickets} where ${s.tickets.giveawayId} = ${s.giveaways.id})`,
    eventId: s.events.id, eventSlug: s.events.slug, eventTitle: s.events.title, startsAt: s.events.startsAt,
    ticketSteps: s.events.ticketSteps, vipEntryCents: s.events.vipEntryCents, cityName: s.cities.name,
  }).from(s.giveaways).innerJoin(s.events, eq(s.events.id, s.giveaways.eventId)).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(eq(s.giveaways.slug, slug)).limit(1);
  return row ?? null;
}

export async function getRegistration(eventId: string, userId: string) {
  await connection();
  const [r] = await db.select({
    code: s.cards.code, jokerChoice: s.registrations.jokerChoice, fulfillment: s.registrations.fulfillment,
  }).from(s.registrations).innerJoin(s.cards, eq(s.cards.id, s.registrations.cardId))
    .where(and(eq(s.registrations.eventId, eventId), eq(s.registrations.userId, userId))).limit(1);
  return r ?? null;
}

type ScoredEvent = { id: string; costCents: number; artCharityPercent: number; auctionCharityPercent: number };

// The event contract's numbers: revenue by kind, cost, profit, and the charity's donation: its
// share of the art sales and of the auction sales.
export async function getScoreboard({ id: eventId, costCents, artCharityPercent, auctionCharityPercent }: ScoredEvent) {
  await connection();
  const byKind = await db.select({ kind: s.orders.kind, cents: sql<number>`sum(${s.orders.totalCents})::int`, buyers: sql<number>`count(distinct ${s.orders.userId})::int` })
    .from(s.orders).where(and(eq(s.orders.eventId, eventId), eq(s.orders.status, "paid"))).groupBy(s.orders.kind);
  const get = (k: string) => byKind.find((r) => r.kind === k)?.cents ?? 0;
  const revenue = byKind.reduce((t, r) => t + r.cents, 0);
  const net = revenue - costCents;
  const charity = Math.round((get("art") * artCharityPercent + get("lot") * auctionCharityPercent) / 100);
  const buyers = await db.select({ n: sql<number>`count(distinct ${s.orders.userId})::int` }).from(s.orders)
    .where(and(eq(s.orders.eventId, eventId), eq(s.orders.status, "paid")));
  return {
    revenue, costCents, net, charity, groupProfit: Math.max(0, net - charity),
    tickets: get("ticket"), food: get("food"), products: get("lot"), art: get("art"),
    committed: buyers[0]?.n ?? 0,
    fundedPercent: costCents ? Math.round((revenue / costCents) * 100) : 0,
  };
}

// Every sale at the event, newest first, with who sold and who bought (shown masked to
// anyone who is not a VIP, when the buyer is a VIP).
export async function listEventSales(eventId: string) {
  await connection();
  return db.select({
    id: s.orderItems.id, label: s.orderItems.label, quantity: s.orderItems.quantity, unitPriceCents: s.orderItems.unitPriceCents,
    buyer: s.users.username, buyerRole: s.users.role, buyerTier: s.users.membershipTier, buyerShown: s.users.showOnScoreboard,
    createdAt: s.orders.createdAt, kind: s.orders.kind,
    soldBy: sql<string>`coalesce(${s.artists.name}, ${s.lots.maker}, 'Heart Over Money')`,
    artSlug: s.artworks.slug, lotId: s.lots.id,
  }).from(s.orderItems)
    .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
    .innerJoin(s.users, eq(s.users.id, s.orders.userId))
    .leftJoin(s.artworks, eq(s.artworks.id, s.orderItems.artworkId))
    .leftJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
    .leftJoin(s.lots, eq(s.lots.id, s.orderItems.lotId))
    .where(and(eq(s.orders.eventId, eventId), eq(s.orders.status, "paid"), inArray(s.orders.kind, ["art", "lot"])))
    .orderBy(desc(s.orders.createdAt));
}

// Posted photos still on the wall, newest first: one event's, or every event's for the Posts
// feed. Each carries its event, for the hashtags and the link back to the event.
export async function listPhotos(eventId: string | null, viewerId?: string) {
  await connection();
  return db.select({
    id: s.photos.id, image: s.photos.image, caption: s.photos.caption, hashtags: s.photos.hashtags, createdAt: s.photos.createdAt,
    userId: s.photos.userId, username: s.users.username,
    eventSlug: s.events.slug, eventTitle: s.events.title, eventStartsAt: s.events.startsAt, cityName: s.cities.name,
    likes: sql<number>`(select count(*)::int from ${s.photoLikes} where ${s.photoLikes.photoId} = ${s.photos.id})`,
    liked: viewerId
      ? sql<boolean>`exists(select 1 from ${s.photoLikes} where ${s.photoLikes.photoId} = ${s.photos.id} and ${s.photoLikes.userId} = ${viewerId})`
      : sql<boolean>`false`,
    downvoted: viewerId
      ? sql<boolean>`exists(select 1 from ${s.photoDownvotes} where ${s.photoDownvotes.photoId} = ${s.photos.id} and ${s.photoDownvotes.userId} = ${viewerId})`
      : sql<boolean>`false`,
  }).from(s.photos).innerJoin(s.users, eq(s.users.id, s.photos.userId))
    .innerJoin(s.events, eq(s.events.id, s.photos.eventId)).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
    .where(and(isNull(s.photos.removedAt), eventId ? eq(s.photos.eventId, eventId) : undefined, ...photosFor(viewerId)))
    .orderBy(desc(s.photos.createdAt)).limit(100);
}

// Photos taken off the wall, for admins to review and restore.
export async function listRemovedPhotos() {
  await connection();
  return db.select({
    id: s.photos.id, image: s.photos.image, caption: s.photos.caption, username: s.users.username,
    eventTitle: s.events.title, removedAt: s.photos.removedAt, removedBy: s.photos.removedBy,
    downvotes: sql<number>`(select count(*)::int from ${s.photoDownvotes} where ${s.photoDownvotes.photoId} = ${s.photos.id})`,
  }).from(s.photos).innerJoin(s.users, eq(s.users.id, s.photos.userId)).innerJoin(s.events, eq(s.events.id, s.photos.eventId))
    .where(isNotNull(s.photos.removedAt)).orderBy(desc(s.photos.removedAt));
}

// Who sells a menu item: its vendor, or Heart Over Money itself.
const vendorName = sql<string>`coalesce(${s.vendors.name}, 'Heart Over Money')`;

// The event's menu, vendor by vendor (Heart Over Money's own first).
export async function listMenu(eventId: string) {
  await connection();
  return db.select({
    id: s.menuItems.id, name: s.menuItems.name, category: s.menuItems.category, priceCents: s.menuItems.priceCents,
    vendor: vendorName,
  }).from(s.menuItems).leftJoin(s.vendors, eq(s.vendors.id, s.menuItems.vendorId)).where(eq(s.menuItems.eventId, eventId))
    .orderBy(sql`${s.vendors.name} nulls first`, asc(s.menuItems.category), asc(s.menuItems.priceCents));
}

export async function listCities() {
  await connection();
  return db.select().from(s.cities).orderBy(asc(s.cities.visitedOn));
}

export const getCity = cache(async (slug: string) => {
  await connection();
  const [city] = await db.select().from(s.cities).where(eq(s.cities.slug, slug)).limit(1);
  return city ?? null;
});

export const getCertificate = cache(async (code: string) => {
  await connection();
  const [row] = await db.select({
    editionId: s.editions.id, ownerId: s.editions.ownerId, status: s.editions.status, statusNote: s.editions.statusNote,
    code: s.editions.certificateCode, number: s.editions.number, issuedAt: s.editions.issuedAt,
    title: s.artworks.title, slug: s.artworks.slug, editionSize: s.artworks.editionSize, kind: s.artworks.kind,
    images: s.artworks.images, description: s.artworks.description,
    artistName: s.artists.name, artistBio: s.artists.bio,
    cityName: s.cities.name, cityState: s.cities.state, citySlug: s.cities.slug, songTitle: s.cities.songTitle,
    story: s.cities.story, cityId: s.cities.id, artistSlug: s.artists.slug,
    owners: sql<number>`(select count(*)::int from ${s.provenance} where ${s.provenance.editionId} = ${s.editions.id})`,
  }).from(s.editions)
    .innerJoin(s.artworks, eq(s.artworks.id, s.editions.artworkId))
    .innerJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
    .innerJoin(s.cities, eq(s.cities.id, s.artworks.cityId))
    .where(eq(s.editions.certificateCode, code)).limit(1);
  return row ?? null;
});

export async function listVault(userId: string) {
  await connection();
  return db.select({
    code: s.editions.certificateCode, number: s.editions.number, issuedAt: s.editions.issuedAt,
    title: s.artworks.title, slug: s.artworks.slug, editionSize: s.artworks.editionSize, images: s.artworks.images,
    kind: s.artworks.kind, cityName: s.cities.name, status: s.editions.status,
  }).from(s.editions)
    .innerJoin(s.artworks, eq(s.artworks.id, s.editions.artworkId))
    .innerJoin(s.cities, eq(s.cities.id, s.artworks.cityId))
    .where(eq(s.editions.ownerId, userId)).orderBy(desc(s.editions.issuedAt));
}

// Seats taken in the 700 Club (its tier and the one above it).
export async function clubSeatsTaken() {
  await connection();
  return seatsTaken();
}

// Seats taken in a tier that has its own (Super Optimistic VIP's 100).
export async function tierSeatsTaken(tierId: TierId) {
  await connection();
  return tierTaken(tierId);
}

const cartFields = {
  artworkId: s.artworks.id, slug: s.artworks.slug, title: s.artworks.title, images: s.artworks.images,
  priceCents: s.artworks.priceCents, editionSize: s.artworks.editionSize, kind: s.artworks.kind, releasesAt: s.artworks.releasesAt,
  artistName: s.artists.name, sold: soldCount,
};

export async function getCart(userId: string) {
  await connection();
  return db.select({ ...cartFields, quantity: s.cartItems.quantity }).from(s.cartItems)
    .innerJoin(s.artworks, eq(s.artworks.id, s.cartItems.artworkId))
    .innerJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
    .where(eq(s.cartItems.userId, userId)).orderBy(asc(s.artworks.title));
}

// A visitor's cart (from the cookie), in the same shape as an account's.
export async function getGuestCart(lines: { artworkId: string; quantity: number }[]) {
  await connection();
  if (!lines.length) return [];
  const rows = await db.select(cartFields).from(s.artworks)
    .innerJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
    .where(inArray(s.artworks.id, lines.map((l) => l.artworkId))).orderBy(asc(s.artworks.title));
  return rows.map((r) => ({ ...r, quantity: lines.find((l) => l.artworkId === r.artworkId)!.quantity }));
}

// What a seller's account has sold, paid and not refunded: an artist's art, the auction lots
// they sold or donated, and a vendor's food. Empty for an account that sells nothing.
export async function listSellerSales(userId: string) {
  await connection();
  const paid = eq(s.orders.status, "paid");
  const total = { items: sql<number>`coalesce(sum(${s.orderItems.quantity}), 0)::int`, cents: sql<number>`coalesce(sum(${s.orderItems.quantity} * ${s.orderItems.unitPriceCents}), 0)::int` };
  const [[art], [lots], [food]] = await Promise.all([
    db.select(total).from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
      .innerJoin(s.artworks, eq(s.artworks.id, s.orderItems.artworkId)).innerJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
      .where(and(paid, eq(s.artists.userId, userId))),
    db.select(total).from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
      .innerJoin(s.lots, eq(s.lots.id, s.orderItems.lotId)).where(and(paid, eq(s.lots.sellerId, userId))),
    db.select(total).from(s.orderItems).innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
      .innerJoin(s.menuItems, eq(s.menuItems.id, s.orderItems.menuItemId)).innerJoin(s.vendors, eq(s.vendors.id, s.menuItems.vendorId))
      .where(and(paid, eq(s.vendors.userId, userId))),
  ]);
  const [[artist], [seller], [vendor]] = await Promise.all([
    db.select({ id: s.artists.id }).from(s.artists).where(eq(s.artists.userId, userId)).limit(1),
    db.select({ id: s.lots.id }).from(s.lots).where(eq(s.lots.sellerId, userId)).limit(1),
    db.select({ id: s.vendors.id }).from(s.vendors).where(eq(s.vendors.userId, userId)).limit(1),
  ]);
  const linked = { artist: !!artist, seller: !!seller, vendor: !!vendor };
  return [
    linked.artist && { label: "Art", ...art },
    linked.seller && { label: "Auction lots", ...lots },
    linked.vendor && { label: "Food", ...food },
  ].filter((r) => !!r);
}

export async function listOrders(userId: string) {
  await connection();
  return db.select().from(s.orders).where(and(eq(s.orders.userId, userId), PLACED)).orderBy(desc(s.orders.createdAt)).limit(20);
}

// The order of an auction lot this member won and hasn't paid for yet.
export async function getUnpaidWin(lotId: string, userId: string) {
  await connection();
  const [order] = await db.select({ id: s.orders.id }).from(s.orders).innerJoin(s.orderItems, eq(s.orderItems.orderId, s.orders.id))
    .where(and(eq(s.orderItems.lotId, lotId), eq(s.orders.userId, userId), eq(s.orders.status, "pending"), eq(s.orders.owed, true))).limit(1);
  return order?.id ?? null;
}

// One of the member's own orders with its items, paid or not.
export async function getOwnOrder(id: string, userId: string) {
  await connection();
  if (!isUuid(id)) return null;
  const [order] = await db.select().from(s.orders).where(and(eq(s.orders.id, id), eq(s.orders.userId, userId))).limit(1);
  return order ? { order, items: await orderLines(id) } : null;
}

// An order's items as its buyer reads them: food also says which vendor to get it from.
export function orderLines(orderId: string) {
  return db.select({ ...getTableColumns(s.orderItems), vendor: sql<string | null>`case when ${s.orderItems.menuItemId} is not null then ${vendorName} end` })
    .from(s.orderItems)
    .leftJoin(s.menuItems, eq(s.menuItems.id, s.orderItems.menuItemId))
    .leftJoin(s.vendors, eq(s.vendors.id, s.menuItems.vendorId))
    .where(eq(s.orderItems.orderId, orderId));
}

// What a paid order led to: the certificate of each numbered piece, and the event it was for.
export async function orderResults(order: { id: string; eventId: string | null }) {
  const [editions, [event]] = await Promise.all([
    db.select({ code: s.editions.certificateCode, number: s.editions.number, title: s.artworks.title, size: s.artworks.editionSize })
      .from(s.editions).innerJoin(s.artworks, eq(s.artworks.id, s.editions.artworkId)).where(eq(s.editions.orderId, order.id))
      .orderBy(asc(s.artworks.title), asc(s.editions.number)),
    order.eventId ? db.select({ slug: s.events.slug }).from(s.events).where(eq(s.events.id, order.eventId)).limit(1) : [],
  ]);
  return { editions, eventSlug: event?.slug ?? null };
}

export type SearchFilters = { available?: boolean; type?: "art" | "merch" | "shoes" };

// Products search: art, auction lots, collections and artists. `available` leaves out sold-out
// pieces; `type` narrows the art to fine art (prints and founders art), merch or shoes. With no
// words, the filters alone list everything they allow; with neither, there is nothing to list.
export async function search(term: string, filters: SearchFilters = {}) {
  await connection();
  if (!term && !filters.type && !filters.available) return { artworks: [], lots: [], cities: [], artists: [] };
  const like = contains(term);
  const artWhere = [or(ilike(s.artworks.title, like), ilike(s.artists.name, like), ilike(s.cities.name, like))];
  if (filters.available) artWhere.push(sql`${soldCount} < ${s.artworks.editionSize}`);
  if (filters.type === "art") artWhere.push(inArray(s.artworks.kind, ["print", "founders_art"]));
  if (filters.type === "merch" || filters.type === "shoes") artWhere.push(eq(s.artworks.kind, filters.type));
  const art = db.select(artworkCard).from(s.artworks)
      .innerJoin(s.artists, eq(s.artists.id, s.artworks.artistId))
      .innerJoin(s.cities, eq(s.cities.id, s.artworks.cityId))
      .where(and(...artWhere)).orderBy(asc(s.artworks.title)).$dynamic();
  const lotQuery = db.select(lotCard).from(s.lots).where(and(listed, or(ilike(s.lots.title, like), ilike(s.lots.maker, like)),
    filters.available ? and(eq(s.lots.status, "open"), gt(s.lots.auctionEndsAt, new Date())) : undefined))
    .orderBy(asc(s.lots.auctionEndsAt)).$dynamic();
  // Without words every match is listed. Lots have no kind, and artists and collections are
  // found only by name.
  const [artworks, lots, cities, artists] = await Promise.all([
    term ? art.limit(30) : art,
    !term && filters.type ? [] : term ? lotQuery.limit(10) : lotQuery,
    term ? db.select().from(s.cities).where(ilike(s.cities.name, like)).limit(10) : [],
    term ? db.select({ slug: s.artists.slug, name: s.artists.name }).from(s.artists).where(ilike(s.artists.name, like)).limit(10) : [],
  ]);
  return { artworks, lots, cities, artists };
}

export const getArtist = cache(async (slug: string, viewerId?: string) => {
  await connection();
  const [row] = await db.select({
    id: s.artists.id, slug: s.artists.slug, name: s.artists.name, bio: s.artists.bio,
    followers: sql<number>`(select count(*)::int from ${s.follows} where ${s.follows.artistId} = ${s.artists.id})`,
    following: viewerId
      ? sql<boolean>`exists(select 1 from ${s.follows} where ${s.follows.artistId} = ${s.artists.id} and ${s.follows.userId} = ${viewerId})`
      : sql<boolean>`false`,
  }).from(s.artists).where(eq(s.artists.slug, slug)).limit(1);
  return row ?? null;
});

export async function listArtists() {
  await connection();
  return db.select({ slug: s.artists.slug, name: s.artists.name, bio: s.artists.bio }).from(s.artists).orderBy(asc(s.artists.name));
}

const filmCard = {
  slug: s.films.slug, title: s.films.title, kind: s.films.kind, summary: s.films.summary, poster: s.films.poster,
  minutes: s.films.minutes, publishedAt: s.films.publishedAt, videoUrl: s.films.videoUrl,
  cityName: s.cities.name, citySlug: s.cities.slug,
};

export async function listFilms(kind?: string) {
  await connection();
  return db.select(filmCard).from(s.films).leftJoin(s.cities, eq(s.cities.id, s.films.cityId))
    .where(kind ? sql`${s.films.kind} = ${kind}` : undefined).orderBy(desc(s.films.publishedAt));
}

export const getFilm = cache(async (slug: string) => {
  await connection();
  const [row] = await db.select({ ...filmCard, body: s.films.body, cityState: s.cities.state })
    .from(s.films).leftJoin(s.cities, eq(s.cities.id, s.films.cityId)).where(eq(s.films.slug, slug)).limit(1);
  return row ?? null;
});

// The film to show with a city's art: its music video if it has one, else its newest film.
export async function filmForCity(citySlug: string) {
  await connection();
  const [row] = await db.select({ slug: s.films.slug, title: s.films.title, kind: s.films.kind })
    .from(s.films).innerJoin(s.cities, eq(s.cities.id, s.films.cityId)).where(eq(s.cities.slug, citySlug))
    .orderBy(sql`${s.films.kind} = 'music_video' desc`, desc(s.films.publishedAt)).limit(1);
  return row ?? null;
}

// Posts search: photos on the walls (by caption, poster or city), events and films.
export async function searchPosts(term: string, viewerId?: string) {
  await connection();
  const like = contains(term);
  const [photos, events, films] = await Promise.all([
    db.select({
      id: s.photos.id, image: s.photos.image, caption: s.photos.caption, username: s.users.username,
      eventSlug: s.events.slug, eventTitle: s.events.title, cityName: s.cities.name,
    }).from(s.photos).innerJoin(s.users, eq(s.users.id, s.photos.userId))
      .innerJoin(s.events, eq(s.events.id, s.photos.eventId)).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
      .where(and(isNull(s.photos.removedAt), ...photosFor(viewerId), or(ilike(s.photos.caption, like), ilike(s.users.username, like), ilike(s.cities.name, like),
        ilike(s.events.title, like), sql`${s.photos.hashtags}::text ilike ${contains(term.replace(/^#/, ""))}`)))
      .orderBy(desc(s.photos.createdAt)).limit(30),
    db.select({ slug: s.events.slug, title: s.events.title, startsAt: s.events.startsAt, cityName: s.cities.name })
      .from(s.events).innerJoin(s.cities, eq(s.cities.id, s.events.cityId))
      .where(or(ilike(s.events.title, like), ilike(s.cities.name, like), ilike(s.events.venue, like))).limit(10),
    db.select({ slug: s.films.slug, title: s.films.title, kind: s.films.kind }).from(s.films)
      .leftJoin(s.cities, eq(s.cities.id, s.films.cityId))
      .where(or(ilike(s.films.title, like), ilike(s.films.summary, like), ilike(s.cities.name, like))).limit(10),
  ]);
  return { photos, events, films };
}
