"use server";

// Buying: the cart, checkout, Buy Now and bids. Checkout and Buy Now start an order, which its
// pay page (/orders/[id]/pay) charges. Every action checks who is buying itself.
import bcrypt from "bcryptjs";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { isHidden, minimumBid } from "@/lib/auctions";
import { isUuid } from "@/lib/admin-forms";
import { getUser } from "@/lib/dal";
import { sendEmailCode, takeEmailCode } from "@/lib/email-code";
import { money } from "@/lib/format";
import { readGuestCart, writeGuestCart } from "@/lib/guest-cart";
import { VIP_FROM, needsVip } from "@/lib/membership";
import { tellOutbid } from "@/lib/outbid";
import { type Buyer, OrderError } from "@/lib/payments/goods";
import { beginOrder } from "@/lib/payments/begin";
import { createSession } from "@/lib/session";
import { newUsername } from "@/lib/usernames";

// `confirm` is the email a checkout code went to, which the form then asks for. `keep` leaves
// what was typed in the form, as an error does.
export type ActionState = { error?: string; ok?: string; confirm?: string; keep?: boolean } | undefined;

const GUEST_VIP_ONLY = "Art and early drops are for VIP members. Sign in as a VIP to check out.";
// At the live auction anyone signed in can bid, except on art (the client's "art is VIP only").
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

// A guest checking out gives an email, then the code emailed to it, so nobody can open an
// account under someone else's address. The order is kept under an account for that email
// (no password; "Forgot details?" sets one), so their order page, certificates and vault work
// as anyone's. An email that already has an account has to sign in instead.
async function guestBuyer(form: FormData, shipAddress: string | null): Promise<Buyer | NonNullable<ActionState>> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!z.email().safeParse(email).success) return { error: "Enter your email for the receipt." };
  const taken = { error: "There's already an account with this email. Sign in to check out." };
  const [existing] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, email)).limit(1);
  if (existing) return taken;
  const lines = await readGuestCart();
  const pieces = lines.length ? await db.select({ kind: s.artworks.kind, releasesAt: s.artworks.releasesAt }).from(s.artworks)
    .where(inArray(s.artworks.id, lines.map((l) => l.artworkId))) : [];
  if (!pieces.length) return { error: "Your cart is empty." };
  if (pieces.some((p) => needsVip(p.kind) || (p.releasesAt && p.releasesAt > new Date()))) return { error: GUEST_VIP_ONLY };

  // A code typed for one email is no use once the email has been changed: send a new one.
  const code = form.get("sentTo") === email ? String(form.get("code") ?? "").replace(/\s/g, "") : "";
  if (!code) return askForCode(email);
  if (!(await takeEmailCode(email, code))) {
    return { error: "That code isn't right or has expired. Check the newest email, or send a new code.", confirm: email };
  }

  const username = await newUsername(email);
  const [created] = await db.insert(s.users).values({
    email, username, displayName: username, shipAddress,
    passwordHash: await bcrypt.hash(randomBytes(32).toString("hex"), 10),
  }).onConflictDoNothing({ target: s.users.email }).returning({ id: s.users.id });
  if (!created) return taken;
  await createSession(created.id); // which also moves the cart into the new account
  return { id: created.id, email, isVip: false };
}

async function askForCode(email: string): Promise<NonNullable<ActionState>> {
  // nginx sets X-Real-IP itself, so a visitor can't choose it.
  const sent = await sendEmailCode(email, (await headers()).get("x-real-ip") ?? "local");
  if (sent === "failed") return { error: "We couldn't send your code. Please try again in a moment." };
  if (sent === "too many") return { error: "Too many codes have been sent. Use the newest one, or try again in an hour.", confirm: email };
  const ok = sent === "sent" ? `We emailed a 6-digit code to ${email}.` : `We just sent a code to ${email}. Give it a minute to arrive.`;
  return { ok, confirm: email, keep: true };
}

export async function checkout(_: ActionState, form: FormData): Promise<ActionState> {
  const fulfillment = form.get("fulfillment") === "ship" ? "ship" : "pickup";
  const shipAddress = String(form.get("address") ?? "").trim();
  if (fulfillment === "ship" && shipAddress.length < 10) return { error: "Enter the full shipping address.", confirm: String(form.get("sentTo") ?? "") || undefined };
  const buyer = (await getUser()) ?? (await guestBuyer(form, fulfillment === "ship" ? shipAddress : null));
  if (!("id" in buyer)) return buyer;

  const wanted = await db.select({ artworkId: s.cartItems.artworkId, quantity: s.cartItems.quantity }).from(s.cartItems).where(eq(s.cartItems.userId, buyer.id));
  if (!wanted.length) return { error: "Your cart is empty." };
  return beginOrder(buyer, { kind: "art", wanted, fulfillment, shipAddress: fulfillment === "ship" ? shipAddress : null });
}

export async function buyNow(_: ActionState, form: FormData): Promise<ActionState> {
  const lotId = form.get("lotId");
  if (!isUuid(lotId)) return { error: "This lot can't be bought outright." };
  const user = await signedIn(`/auctions/${lotId}`);
  const [lot] = await db.select({ eventId: s.lots.eventId }).from(s.lots).where(eq(s.lots.id, lotId)).limit(1);
  if (!lot) return { error: "This lot can't be bought outright." };
  return beginOrder(user, { kind: "lot", wanted: [{ lotId, quantity: 1 }], eventId: lot.eventId, fulfillment: "pickup" });
}

export async function placeBid(_: ActionState, form: FormData): Promise<ActionState> {
  const lotId = form.get("lotId");
  if (!isUuid(lotId)) return { error: "Bidding on this lot has closed." };
  const user = await signedIn(`/auctions/${lotId}`);
  const amountCents = Math.round(Number(form.get("amount")) * 100);
  if (!Number.isFinite(amountCents) || amountCents <= 0) return { error: "Enter a bid amount." };
  const now = new Date();
  let passed: { userId: string; title: string } | null = null;
  try {
    passed = await db.transaction(async (tx) => {
      await tx.execute(sql`select id from ${s.lots} where id = ${lotId} for update`);
      const [lot] = await tx.select().from(s.lots).where(eq(s.lots.id, lotId)).limit(1);
      if (!lot || lot.status !== "open") throw new OrderError("Bidding on this lot has closed.");
      if (isHidden(lot, now)) throw new OrderError("This lot isn't listed yet.");
      if (lot.isArt && !user.isVip) throw new OrderError(ART_LOT_VIP_ONLY);
      if (now < lot.auctionStartsAt) throw new OrderError("Bidding opens when the live auction starts at the event.");
      if (now > lot.auctionEndsAt) throw new OrderError("Bidding on this lot has closed.");
      const [leader] = await tx.select({ userId: s.bids.userId, amountCents: s.bids.amountCents }).from(s.bids)
        .where(eq(s.bids.lotId, lotId)).orderBy(desc(s.bids.amountCents)).limit(1);
      const top = leader?.amountCents ?? null;
      const min = minimumBid(lot, top);
      if (amountCents < min) throw new OrderError(top ? `The next bid has to be at least ${money(min)}.` : `Bids start at ${money(min)}.`);
      await tx.insert(s.bids).values({ lotId, userId: user.id, amountCents });
      // Raising your own leading bid outbids nobody.
      return leader && leader.userId !== user.id ? { userId: leader.userId, title: lot.title } : null;
    });
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    throw err;
  }
  if (passed) {
    const outbid = { ...passed, lotId, cents: amountCents };
    after(() => tellOutbid(outbid));
  }
  revalidatePath(`/auctions/${lotId}`);
  revalidatePath("/auctions");
  return { ok: "Your bid is in." };
}
