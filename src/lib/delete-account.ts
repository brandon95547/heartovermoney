// "Delete my account": ends the membership, then erases everything about the person. Their row
// stays without a name, because orders and certificates of authenticity need an owner.
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { and, eq, exists, gt, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { endAppleLinks } from "@/lib/apple-links";
import { stopCharges } from "@/lib/payments/memberships";
import { uploadPath } from "@/lib/uploads";

export const FORMER_NAME = "Former member";

// Throws, and erases nothing, when Square can't be told to stop charging.
export async function deleteAccount(userId: string) {
  await stopCharges(userId);
  const images = await db.transaction(async (tx) => {
    const photos = await tx.delete(s.photos).where(eq(s.photos.userId, userId)).returning({ image: s.photos.image });
    for (const table of [s.follows, s.cartItems, s.photoLikes, s.photoDownvotes, s.jokerTimers, s.passwordResets, s.subscriptions, s.pushTokens, s.signInCodes]) {
      await tx.delete(table).where(eq(table.userId, userId));
    }
    await tx.delete(s.messages).where(or(eq(s.messages.senderId, userId), eq(s.messages.recipientId, userId)));
    await tx.delete(s.connections).where(or(eq(s.connections.userId, userId), eq(s.connections.otherId, userId)));
    await tx.delete(s.blocks).where(or(eq(s.blocks.userId, userId), eq(s.blocks.blockedId, userId)));
    await tx.delete(s.reports).where(or(eq(s.reports.reporterId, userId), eq(s.reports.personId, userId)));
    await tx.delete(s.contactMessages).where(eq(s.contactMessages.userId, userId));
    // A bid nobody can collect mustn't win, and a card at an event to come goes back in the deck.
    await tx.delete(s.bids).where(and(eq(s.bids.userId, userId), inArray(s.bids.lotId, tx.select({ id: s.lots.id }).from(s.lots).where(eq(s.lots.status, "open")))));
    await tx.delete(s.registrations).where(and(eq(s.registrations.userId, userId), inArray(s.registrations.eventId, tx.select({ id: s.events.id }).from(s.events).where(gt(s.events.startsAt, new Date())))));
    await tx.update(s.registrations).set({ shipAddress: null }).where(eq(s.registrations.userId, userId));
    await tx.delete(s.orders).where(and(eq(s.orders.userId, userId), eq(s.orders.status, "pending"), eq(s.orders.owed, false)));
    for (const [table, key] of [[s.artists, s.artists.userId], [s.vendors, s.vendors.userId]] as const) {
      await tx.update(table).set({ userId: null }).where(eq(key, userId));
    }
    await tx.update(s.lots).set({ sellerId: null }).where(eq(s.lots.sellerId, userId));
    const [{ email }] = await tx.select({ email: s.users.email }).from(s.users).where(eq(s.users.id, userId));
    await tx.delete(s.signInTries).where(eq(s.signInTries.email, email));
    await tx.update(s.users).set({
      email: `${userId}@deleted.invalid`, username: `former-${userId.slice(0, 13)}`, displayName: FORMER_NAME, passwordHash: "deleted", appleId: null,
      tagline: null, shipAddress: null, role: "member", membershipTier: null, membershipSince: null, emailUpdates: false,
      listedAsAttendee: false, showOnScoreboard: false, deletedAt: new Date(), sessionVersion: sql`${s.users.sessionVersion} + 1`,
    }).where(eq(s.users.id, userId));
    return photos.map((p) => p.image);
  });
  await forgetAddresses();
  await endAppleLinks();
  for (const image of images.filter((i) => i.startsWith("/media/"))) {
    await fs.rm(uploadPath(path.basename(image)), { force: true }).catch((err) => console.error(`[delete account] ${image} is still on disk:`, err));
  }
}

// A deleted person's order that is still to be shipped keeps its address until it has gone. Run
// every hour.
export async function forgetAddresses() {
  await db.update(s.orders).set({ shipAddress: null }).where(and(
    isNotNull(s.orders.shipAddress), or(isNotNull(s.orders.fulfilledAt), ne(s.orders.status, "paid")),
    exists(db.select({ one: sql`1` }).from(s.users).where(and(eq(s.users.id, s.orders.userId), isNotNull(s.users.deletedAt)))),
  ));
}
