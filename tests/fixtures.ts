// Rows the payment tests buy and buy with. Every name is new, so test files can run side by side.
import { randomUUID } from "node:crypto";
import { db, schema as s } from "@/db";
import type { Buyer } from "@/lib/payments/goods";

const DAY = 86_400_000;
const one = <T>(rows: T[]) => rows[0];

export async function member(vip = true): Promise<Buyer & { displayName: string }> {
  const name = `t-${randomUUID()}`;
  const u = one(await db.insert(s.users).values({ email: `${name}@heart.test`, passwordHash: "x", username: name, displayName: "Test" }).returning());
  return { id: u.id, email: u.email, displayName: u.displayName, isVip: vip };
}

async function city() {
  return one(await db.insert(s.cities).values({ slug: randomUUID(), name: "Tulsa", state: "OK", story: "", heroImage: "x" }).returning());
}

export async function artwork(over: Partial<typeof s.artworks.$inferInsert> = {}) {
  const artist = one(await db.insert(s.artists).values({ slug: randomUUID(), name: "Artist" }).returning());
  return one(await db.insert(s.artworks).values({
    slug: randomUUID(), title: `Piece ${randomUUID().slice(0, 8)}`, artistId: artist.id, cityId: (await city()).id, kind: "print", description: "", priceCents: 5000, editionSize: 10,
    images: [], certificatePrefix: "TST", ...over,
  }).returning());
}

export async function event(over: Partial<typeof s.events.$inferInsert> = {}) {
  return one(await db.insert(s.events).values({
    slug: randomUUID(), title: "Event", cityId: (await city()).id, startsAt: new Date(Date.now() + 10 * DAY), venue: "", description: "", costCents: 1,
    charityName: "", hostName: "", ...over,
  }).returning());
}

export async function lot(eventId: string, over: Partial<typeof s.lots.$inferInsert> = {}) {
  return one(await db.insert(s.lots).values({
    eventId, title: "Lot", maker: "", description: "", images: [], quantityLabel: "1", retailValueCents: 1, buyNowCents: 9000, startingBidCents: 100,
    listedAt: new Date(Date.now() - DAY), auctionStartsAt: new Date(Date.now() + DAY), auctionEndsAt: new Date(Date.now() + 2 * DAY), ...over,
  }).returning());
}

export async function menuItem(eventId: string) {
  return one(await db.insert(s.menuItems).values({ eventId, name: "Taco", category: "Food", priceCents: 400 }).returning());
}
