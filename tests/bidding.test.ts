import assert from "node:assert/strict";
import { test } from "node:test";
import { asc, desc, eq } from "drizzle-orm";
import { event, lot, member } from "./fixtures";
import { db, schema as s } from "@/db";
import { LATE_BID_MS, resolveBid } from "@/lib/auctions";
import { myBidLimit, takeBid } from "@/lib/bidding";

const HOUR = 3_600_000;
const liveLot = async (endsInMs = HOUR) => lot((await event()).id, {
  startingBidCents: 10_000, auctionStartsAt: new Date(Date.now() - HOUR), auctionEndsAt: new Date(Date.now() + endsInMs),
});
const lead = async (lotId: string) => (await db.select().from(s.bids).where(eq(s.bids.lotId, lotId)).orderBy(desc(s.bids.amountCents), asc(s.bids.createdAt)))[0];
const count = (lotId: string) => db.$count(s.bids, eq(s.bids.lotId, lotId));
const endOf = async (id: string) => (await db.select().from(s.lots).where(eq(s.lots.id, id)))[0].auctionEndsAt.getTime();

test("a highest bid opens at the least and answers others up to itself", async () => {
  const [amy, ben] = [await member(), await member()];
  const item = await liveLot();
  await takeBid(amy, item.id, 50_000, true);
  assert.equal((await lead(item.id)).amountCents, 10_000);

  const under = await takeBid(ben, item.id, 20_000, false);
  assert.match(under.error!, /still ahead of yours. The current bid is \$225/);
  assert.equal(under.outbid, undefined);
  let top = await lead(item.id);
  assert.deepEqual([top.userId, top.amountCents, top.maxCents], [amy.id, 22_500, 50_000]);
  assert.equal(await myBidLimit(item.id, amy.id), 50_000);
  assert.equal(await myBidLimit(item.id, ben.id), null);

  const over = await takeBid(ben, item.id, 80_000, true);
  assert.deepEqual([over.outbid?.userId, over.outbid?.cents], [amy.id, 52_500]);
  top = await lead(item.id);
  assert.deepEqual([top.userId, top.amountCents, top.maxCents], [ben.id, 52_500, 80_000]);
});

test("equal highest bids go to the first one set", async () => {
  const [amy, ben] = [await member(), await member()];
  const item = await liveLot();
  await takeBid(amy, item.id, 30_000, true);
  assert.ok((await takeBid(ben, item.id, 30_000, true)).error);
  const top = await lead(item.id);
  assert.deepEqual([top.userId, top.amountCents], [amy.id, 30_000]);
  assert.equal(await count(item.id), 2);
});

test("a leader can raise their highest bid without raising the price", async () => {
  const amy = await member();
  const item = await liveLot();
  await takeBid(amy, item.id, 30_000, true);
  assert.ok((await takeBid(amy, item.id, 20_000, true)).error);
  assert.equal((await takeBid(amy, item.id, 90_000, true)).ok, "Your highest bid is now $900.");
  assert.equal(await count(item.id), 1);
  assert.equal(await myBidLimit(item.id, amy.id), 90_000);
});

test("a bid never passes what the leader agreed to, and the next price stops at it", () => {
  const item = { startingBidCents: 10_000 };
  const leader = { userId: "a", cents: 10_000, maxCents: 30_000 };
  const lost = resolveBid(item, leader, "b", 29_000, false);
  assert.ok("bids" in lost);
  assert.deepEqual(lost.bids.map((b) => [b.userId, b.amountCents]), [["b", 29_000], ["a", 30_000]]);
  const won = resolveBid(item, leader, "b", 30_100, true);
  assert.ok("bids" in won);
  assert.deepEqual(won.bids.map((b) => [b.userId, b.amountCents]), [["a", 30_000], ["b", 30_100]]);
});

test("a late bid moves the end; an earlier one, or a raised limit, doesn't", async () => {
  const [amy, ben] = [await member(), await member()];
  const early = await liveLot();
  await takeBid(amy, early.id, 10_000, false);
  assert.equal(await endOf(early.id), early.auctionEndsAt.getTime());

  const late = await liveLot(20_000);
  const before = Date.now();
  await takeBid(amy, late.id, 50_000, true);
  const moved = await endOf(late.id);
  assert.ok(moved >= before + LATE_BID_MS && moved <= Date.now() + LATE_BID_MS);
  await takeBid(amy, late.id, 60_000, true);
  assert.equal(await endOf(late.id), moved);
  await new Promise((r) => setTimeout(r, 5));
  await takeBid(ben, late.id, 20_000, false);
  assert.ok((await endOf(late.id)) > moved);
});

test("a huge amount is refused", async () => {
  assert.ok((await takeBid(await member(), (await liveLot()).id, 10_000_000_000, true)).error);
});
