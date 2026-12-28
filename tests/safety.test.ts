// What Apple and people rely on: deleting an account, blocking, reporting, one-time sign-in codes
// and the check on what people post.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { and, eq } from "drizzle-orm";
import { artwork, event, lot, member } from "./fixtures";
import "./fake-square";
import { db, schema as s } from "@/db";
import { photosFor } from "@/lib/blocks";
import { FORMER_NAME, deleteAccount, forgetAddresses } from "@/lib/delete-account";
import { postingProblem } from "@/lib/posting-check";
import { isAppAddress, newSignInCode, takeSignInCode } from "@/lib/sign-in-code";

const photo = async (userId: string, eventId: string) =>
  (await db.insert(s.photos).values({ userId, eventId, image: "/placeholders/x.webp", caption: "" }).returning())[0];
const seenBy = async (viewer: string | undefined, eventId: string) =>
  (await db.select({ id: s.photos.id }).from(s.photos).where(and(eq(s.photos.eventId, eventId), ...photosFor(viewer)))).map((p) => p.id);

test("deleting an account erases the person and keeps what they bought, without a name", async () => {
  const [me, other, at, piece] = [await member(), await member(), await event(), await artwork()];
  const forSale = await lot(at.id);
  await photo(me.id, at.id);
  await db.insert(s.messages).values([{ senderId: me.id, recipientId: other.id, eventId: at.id, body: "hi" }, { senderId: other.id, recipientId: me.id, eventId: at.id, body: "hello" }]);
  await db.insert(s.bids).values({ lotId: forSale.id, userId: me.id, amountCents: 500 });
  await db.insert(s.pushTokens).values({ token: `ExponentPushToken[${me.id}]`, userId: me.id });
  const [waiting] = await db.insert(s.orders).values({ userId: me.id, kind: "art", status: "paid", totalCents: 5000, fulfillment: "ship", shipAddress: "1 Main St" }).returning();
  await db.insert(s.editions).values({ artworkId: piece.id, number: 1, ownerId: me.id, orderId: waiting.id, certificateCode: `T-${me.id}` });

  await deleteAccount(me.id);

  const [gone] = await db.select().from(s.users).where(eq(s.users.id, me.id));
  assert.equal(gone.displayName, FORMER_NAME);
  assert.ok(gone.deletedAt && !gone.email.includes("heart.test") && gone.passwordHash === "deleted" && gone.sessionVersion === 1);
  assert.equal((await db.select().from(s.photos).where(eq(s.photos.userId, me.id))).length, 0);
  assert.equal((await db.select().from(s.messages).where(eq(s.messages.eventId, at.id))).length, 0);
  assert.equal((await db.select().from(s.bids).where(eq(s.bids.userId, me.id))).length, 0);
  assert.equal((await db.select().from(s.pushTokens).where(eq(s.pushTokens.userId, me.id))).length, 0);
  assert.equal((await db.select().from(s.editions).where(eq(s.editions.ownerId, me.id))).length, 1);
  // The parcel still has to go out: its address is kept until it has.
  const address = async () => (await db.select({ a: s.orders.shipAddress }).from(s.orders).where(eq(s.orders.id, waiting.id)))[0].a;
  assert.equal(await address(), "1 Main St");
  await db.update(s.orders).set({ fulfilledAt: new Date() }).where(eq(s.orders.id, waiting.id));
  await forgetAddresses();
  assert.equal(await address(), null);
});

test("a block hides each from the other, and a reported photo is gone for who reported it", async () => {
  const [me, other, third, at] = [await member(), await member(), await member(), await event()];
  const [mine, theirs] = [await photo(me.id, at.id), await photo(other.id, at.id)];
  await db.insert(s.blocks).values({ userId: me.id, blockedId: other.id });
  assert.deepEqual(await seenBy(me.id, at.id), [mine.id]);
  assert.deepEqual(await seenBy(other.id, at.id), [theirs.id]);
  assert.equal((await seenBy(third.id, at.id)).length, 2);
  await db.insert(s.reports).values({ reporterId: third.id, personId: other.id, photoId: theirs.id, reason: "spam" });
  assert.deepEqual(await seenBy(third.id, at.id), [mine.id]);
  assert.equal((await seenBy(undefined, at.id)).length, 2);
});

test("a sign-in code works once, in time, and only with its secret", async () => {
  const me = await member();
  const code = await newSignInCode(me.id);
  assert.equal(await takeSignInCode(code), me.id);
  assert.equal(await takeSignInCode(code), null);
  const check = createHash("sha256").update("secret").digest("hex");
  assert.equal(await takeSignInCode(await newSignInCode(me.id, check)), null);
  assert.equal(await takeSignInCode(await newSignInCode(me.id, check), "secret"), me.id);
  const late = await newSignInCode(me.id);
  await db.update(s.signInCodes).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(s.signInCodes.userId, me.id));
  assert.equal(await takeSignInCode(late), null);
});

test("a sign-in goes back only to the app", () => {
  assert.ok(isAppAddress("heartovermoney://signin"));
  for (const bad of ["https://evil.example", "javascript:alert(1)", "heartovermoney.evil://x", ""]) assert.equal(isAppAddress(bad), false, bad);
});

test("hateful or obscene posts are stopped, ordinary words aren't", () => {
  assert.ok(postingProblem("what a sh1t show"));
  assert.ok(postingProblem("go kill yourself"));
  for (const fine of ["Wow! What a night in Tulsa", "Classic Scunthorpe assessment", "Hell or high water, see you there", ""]) assert.equal(postingProblem(fine), null, fine);
});
