"use server";

// Buying: the cart, checkout, Buy Now and bids. Payment is simulated (orders are marked paid)
// until Stripe test keys are configured. Every action checks who is buying itself.
import bcrypt from "bcryptjs";
import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/dal";
import { certificateCode } from "@/lib/certificates";
import { readGuestCart, writeGuestCart } from "@/lib/guest-cart";
import { VIP_FROM, needsVip } from "@/lib/membership";
import { createSession } from "@/lib/session";
import { newUsername } from "@/lib/usernames";

export type ActionState = { error?: string; ok?: string } | undefined;

const VIP_ONLY = `Art is for VIP members. Become a VIP from ${VIP_FROM} a month.`;
const GUEST_VIP_ONLY = "Art and early drops are for VIP members. Sign in as a VIP to check out.";
// Before a drop's release date, VIPs buy it early (the Collector Club's early access).
const EARLY_ACCESS_ONLY = "This drop isn't released yet. VIP members can buy it early.";
// The auction's rules (development overview page 6, and the client's "art is VIP only"): Buy
// Now before the event is an early deal for VIPs; at the live auction anyone signed in can bid,
// except on art, which stays VIP-only.
const EARLY_VIP_ONLY = `Buy Now before the event is an early deal for VIP members. Become a VIP from ${VIP_FROM} a month.`;
const ART_LOT_VIP_ONLY = `Art lots are for VIP members. Become a VIP from ${VIP_FROM} a month.`;

async function signedIn(next: string) {
  const user = await getUser();
  if (!user) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return user;
}

// Anyone can add to the cart, signed in or not (a visitor's cart is a cookie until they sign in
// or check out). Who may buy what (VIP-only art, early access) is checked at checkout.
export async function addToCart(_: ActionState, form: FormData): Promise<ActionState> {
  const slug = String(form.get("slug") ?? "");
  const [piece] = await db.select({ id: s.artworks.id, size: s.artworks.editionSize })
    .from(s.artworks).where(eq(s.artworks.slug, slug)).limit(1);
  if (!piece) return { error: "That piece no longer exists." };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.editions).where(eq(s.editions.artworkId, piece.id));
  if (n >= piece.size) return { error: "This edition is sold out. It will never be reprinted." };
  const user = await getUser();
  if (user) {
    await db.insert(s.cartItems).values({ userId: user.id, artworkId: piece.id, quantity: 1 })
      .onConflictDoUpdate({ target: [s.cartItems.userId, s.cartItems.artworkId], set: { quantity: sql`least(${s.cartItems.quantity} + 1, 10)` } });
  } else {
    const lines = await readGuestCart();
    const line = lines.find((l) => l.artworkId === piece.id);
    if (line) line.quantity = Math.min(10, line.quantity + 1);
    else lines.push({ artworkId: piece.id, quantity: 1 });
    await writeGuestCart(lines);
  }
  redirect("/cart");
}

export async function setCartQuantity(form: FormData) {
  const artworkId = String(form.get("artworkId") ?? "");
  const quantity = Math.max(0, Math.min(10, Number(form.get("quantity")) || 0));
  const user = await getUser();
  if (user) {
    const where = and(eq(s.cartItems.userId, user.id), eq(s.cartItems.artworkId, artworkId));
    if (quantity === 0) await db.delete(s.cartItems).where(where);
    else await db.update(s.cartItems).set({ quantity }).where(where);
  } else {
    await writeGuestCart((await readGuestCart()).map((l) => (l.artworkId === artworkId ? { ...l, quantity } : l)));
  }
  revalidatePath("/cart");
}

// A guest checking out gives only an email. The order is kept under an account for that email
// (no password; "Forgot details?" sets one), so their order page, certificates and vault work
// as anyone's. An email that already has an account has to sign in instead.
async function guestBuyer(form: FormData, shipAddress: string | null): Promise<{ id: string; isVip: boolean } | { error: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { error: "Enter your email for the receipt." };
  const [existing] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email)).limit(1);
  if (existing) return { error: "There's already an account with this email. Sign in to check out." };
  const lines = await readGuestCart();
  const pieces = lines.length ? await db.select({ kind: s.artworks.kind, releasesAt: s.artworks.releasesAt }).from(s.artworks)
    .where(inArray(s.artworks.id, lines.map((l) => l.artworkId))) : [];
  if (!pieces.length) return { error: "Your cart is empty." };
  if (pieces.some((p) => needsVip(p.kind) || (p.releasesAt && p.releasesAt > new Date()))) return { error: GUEST_VIP_ONLY };
  const username = await newUsername(email);
  const [created] = await db.insert(s.users).values({
    email, username, displayName: username, shipAddress,
    passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
  }).returning({ id: s.users.id });
  await createSession(created.id); // which also moves the cart into the new account
  return { id: created.id, isVip: false };
}

export async function checkout(_: ActionState, form: FormData): Promise<ActionState> {
  const fulfillment = form.get("fulfillment") === "ship" ? "ship" : "pickup";
  const shipAddress = String(form.get("address") ?? "").trim();
  if (fulfillment === "ship" && shipAddress.length < 10) return { error: "Enter the full shipping address." };
  const buyer = (await getUser()) ?? (await guestBuyer(form, fulfillment === "ship" ? shipAddress : null));
  if ("error" in buyer) return buyer;
  const user = buyer;

  let orderId: string;
  try {
    orderId = await db.transaction(async (tx) => {
      const items = await tx.select({
        artworkId: s.cartItems.artworkId, quantity: s.cartItems.quantity, title: s.artworks.title,
        priceCents: s.artworks.priceCents, editionSize: s.artworks.editionSize, prefix: s.artworks.certificatePrefix, kind: s.artworks.kind,
        releasesAt: s.artworks.releasesAt,
        cityName: s.cities.name, cityState: s.cities.state,
      }).from(s.cartItems)
        .innerJoin(s.artworks, eq(s.artworks.id, s.cartItems.artworkId))
        .innerJoin(s.cities, eq(s.cities.id, s.artworks.cityId))
        .where(eq(s.cartItems.userId, user.id));
      if (!items.length) throw new CheckoutError("Your cart is empty.");
      if (!user.isVip && items.some((i) => needsVip(i.kind))) throw new CheckoutError(VIP_ONLY);
      if (!user.isVip && items.some((i) => i.releasesAt && i.releasesAt > new Date())) throw new CheckoutError(EARLY_ACCESS_ONLY);

      const total = items.reduce((t, i) => t + i.priceCents * i.quantity, 0);
      const [order] = await tx.insert(s.orders).values({
        userId: user.id, kind: "art", status: "paid", totalCents: total, fulfillment, shipAddress: fulfillment === "ship" ? shipAddress : null,
      }).returning({ id: s.orders.id });

      for (const i of items) {
        // Lock the artwork so two checkouts can't take the same edition numbers.
        await tx.execute(sql`select id from ${s.artworks} where id = ${i.artworkId} for update`);
        const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(s.editions).where(eq(s.editions.artworkId, i.artworkId));
        if (n + i.quantity > i.editionSize) {
          throw new CheckoutError(`Only ${i.editionSize - n} of "${i.title}" are left.`);
        }
        await tx.insert(s.orderItems).values({ orderId: order.id, label: i.title, artworkId: i.artworkId, quantity: i.quantity, unitPriceCents: i.priceCents });
        const issuedAt = new Date();
        for (let k = 1; k <= i.quantity; k++) {
          const number = n + k;
          const [edition] = await tx.insert(s.editions).values({
            artworkId: i.artworkId, number, ownerId: user.id, orderId: order.id, issuedAt,
            certificateCode: certificateCode({ title: i.title, number, editionSize: i.editionSize, city: i.cityName, state: i.cityState, issuedAt, artistPrefix: i.prefix }),
          }).returning({ id: s.editions.id });
          // The first line of the piece's ownership record.
          await tx.insert(s.provenance).values({ editionId: edition.id, kind: "issued", toUserId: user.id, at: issuedAt });
        }
      }
      await tx.delete(s.cartItems).where(eq(s.cartItems.userId, user.id));
      return order.id;
    });
  } catch (err) {
    if (err instanceof CheckoutError) return { error: err.message };
    throw err;
  }
  redirect(`/orders/${orderId}`);
}

class CheckoutError extends Error {}

export async function buyNow(_: ActionState, form: FormData): Promise<ActionState> {
  const lotId = String(form.get("lotId") ?? "");
  const user = await signedIn(`/auctions/${lotId}`);
  if (!user.isVip) return { error: EARLY_VIP_ONLY };
  const now = new Date();
  let orderId: string;
  try {
    orderId = await db.transaction(async (tx) => {
      await tx.execute(sql`select id from ${s.lots} where id = ${lotId} for update`);
      const [lot] = await tx.select().from(s.lots).where(eq(s.lots.id, lotId)).limit(1);
      if (!lot || lot.status !== "open" || !lot.buyNowCents || (lot.listedAt && now < lot.listedAt)) throw new CheckoutError("This lot can't be bought outright.");
      if (now >= lot.auctionStartsAt) throw new CheckoutError("The live auction has started. Place a bid instead.");
      const [order] = await tx.insert(s.orders).values({
        userId: user.id, kind: "lot", status: "paid", totalCents: lot.buyNowCents, eventId: lot.eventId, fulfillment: "pickup",
      }).returning({ id: s.orders.id });
      await tx.insert(s.orderItems).values({ orderId: order.id, label: lot.title, lotId: lot.id, unitPriceCents: lot.buyNowCents });
      await tx.update(s.lots).set({ status: "sold", buyerId: user.id, soldCents: lot.buyNowCents }).where(eq(s.lots.id, lot.id));
      return order.id;
    });
  } catch (err) {
    if (err instanceof CheckoutError) return { error: err.message };
    throw err;
  }
  redirect(`/orders/${orderId}`);
}

// The next bid must beat the current one by at least this much.
const minIncrement = (cents: number) => (cents < 100_000 ? 2_500 : 5_000);

export async function placeBid(_: ActionState, form: FormData): Promise<ActionState> {
  const lotId = String(form.get("lotId") ?? "");
  const user = await signedIn(`/auctions/${lotId}`);
  const amountCents = Math.round(Number(form.get("amount")) * 100);
  if (!Number.isFinite(amountCents) || amountCents <= 0) return { error: "Enter a bid amount." };
  const now = new Date();
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select id from ${s.lots} where id = ${lotId} for update`);
      const [lot] = await tx.select().from(s.lots).where(eq(s.lots.id, lotId)).limit(1);
      if (!lot || lot.status !== "open") throw new CheckoutError("Bidding on this lot has closed.");
      if (lot.isArt && !user.isVip) throw new CheckoutError(ART_LOT_VIP_ONLY);
      if (now < lot.auctionStartsAt) throw new CheckoutError("Bidding opens when the live auction starts at the event.");
      if (now > lot.auctionEndsAt) throw new CheckoutError("Bidding on this lot has closed.");
      const [{ top }] = await tx.select({ top: sql<number | null>`max(${s.bids.amountCents})` }).from(s.bids).where(eq(s.bids.lotId, lotId));
      const min = top ? top + minIncrement(top) : lot.startingBidCents;
      if (amountCents < min) throw new CheckoutError(`Bids start at $${(min / 100).toLocaleString("en-US")}.`);
      await tx.insert(s.bids).values({ lotId, userId: user.id, amountCents });
    });
  } catch (err) {
    if (err instanceof CheckoutError) return { error: err.message };
    throw err;
  }
  revalidatePath(`/auctions/${lotId}`);
  revalidatePath("/auctions");
  return { ok: "Your bid is in. You're the highest bidder." };
}
