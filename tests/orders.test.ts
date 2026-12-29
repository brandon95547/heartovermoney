import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { and, eq } from "drizzle-orm";
import { square } from "./fake-square";
import { artwork, event, lot, member, menuItem } from "./fixtures";
import { db, schema as s } from "@/db";
import { OrderError, takeBack } from "@/lib/payments/goods";
import { CARD_DECLINED, PAYMENT_FAILED, payOrder, returnMoney, startOrder, sweepOrders } from "@/lib/payments/orders";
import { orderLines } from "@/lib/queries";

const orderOf = async (id: string) => (await db.select().from(s.orders).where(eq(s.orders.id, id)))[0];
const editionsOf = (artworkId: string) => db.select().from(s.editions).where(eq(s.editions.artworkId, artworkId));
const statuses = () => [...square.payments.values()].map((p) => p.status);
const buyArt = async (buyer: Awaited<ReturnType<typeof member>>, artworkId: string, quantity = 1) =>
  (await startOrder(buyer, { kind: "art", wanted: [{ artworkId, quantity }], fulfillment: "pickup" })).id;

beforeEach(() => { square.payments.clear(); square.refunds.clear(); square.fail = null; square.onHold = null; square.calls.length = 0; });
const logged = console.error;
beforeEach(() => { console.error = () => {}; });
afterEach(() => { console.error = logged; });

test("art: charged once, numbered pieces issued, only the bought pieces leave the cart", async () => {
  const [buyer, piece, other] = [await member(), await artwork(), await artwork()];
  await db.insert(s.cartItems).values([{ userId: buyer.id, artworkId: piece.id, quantity: 2 }, { userId: buyer.id, artworkId: other.id, quantity: 1 }]);
  const id = await buyArt(buyer, piece.id, 2);
  assert.equal((await editionsOf(piece.id)).length, 0);
  assert.deepEqual(await payOrder(id, buyer, "ok"), {});
  const order = await orderOf(id);
  assert.equal(order.status, "paid");
  assert.equal(order.cardLabel, "Visa ending 1111");
  assert.ok(order.capturedAt && order.receiptUrl);
  assert.deepEqual((await editionsOf(piece.id)).map((e) => e.number).sort(), [1, 2]);
  assert.deepEqual((await db.select().from(s.cartItems).where(eq(s.cartItems.userId, buyer.id))).map((c) => c.artworkId), [other.id]);
  assert.deepEqual(await payOrder(id, buyer, "ok"), {});
  assert.deepEqual([...square.payments.values()].map((p) => [p.status, p.amount_money.amount]), [["COMPLETED", 10000]]);
});

test("a declined card changes nothing, and the order can be paid with another", async () => {
  const [buyer, piece] = [await member(), await artwork()];
  const id = await buyArt(buyer, piece.id);
  assert.equal((await payOrder(id, buyer, "declined")).error, CARD_DECLINED);
  assert.equal((await orderOf(id)).status, "pending");
  assert.equal((await editionsOf(piece.id)).length, 0);
  assert.deepEqual(await payOrder(id, buyer, "ok"), {});
});

test("a new price is shown before it is charged", async () => {
  const [buyer, piece] = [await member(), await artwork()];
  const id = await buyArt(buyer, piece.id);
  await db.update(s.artworks).set({ priceCents: 6000 }).where(eq(s.artworks.id, piece.id));
  assert.match((await payOrder(id, buyer, "ok")).error!, /now \$60/);
  assert.equal(square.payments.size, 0);
  assert.deepEqual(await payOrder(id, buyer, "ok"), {});
  assert.equal([...square.payments.values()][0].amount_money.amount, 6000);
});

test("the last piece goes to one of two buyers, and the other isn't charged", async () => {
  const [a, b, piece] = [await member(), await member(), await artwork({ editionSize: 1 })];
  const [first, second] = [await buyArt(a, piece.id), await buyArt(b, piece.id)];
  const results = await Promise.all([payOrder(first, a, "ok"), payOrder(second, b, "ok")]);
  assert.equal(results.filter((r) => r.error).length, 1);
  assert.equal((await editionsOf(piece.id)).length, 1);
  assert.equal(statuses().filter((v) => v === "COMPLETED").length, 1);
  assert.ok(!statuses().includes("APPROVED"));
});

test("sold while the card was being held: the hold is let go", async () => {
  const [buyer, e] = [await member(), await event()];
  const l = await lot(e.id);
  const { id } = await startOrder(buyer, { kind: "lot", wanted: [{ lotId: l.id, quantity: 1 }], eventId: e.id });
  square.onHold = async () => { await db.update(s.lots).set({ status: "sold" }).where(eq(s.lots.id, l.id)); };
  assert.match((await payOrder(id, buyer, "ok")).error!, /just been sold/);
  assert.deepEqual(statuses(), ["CANCELED"]);
});

test("the same order paid twice at once is charged once", async () => {
  const [buyer, piece] = [await member(), await artwork()];
  const id = await buyArt(buyer, piece.id);
  assert.deepEqual((await Promise.all([payOrder(id, buyer, "ok"), payOrder(id, buyer, "ok")])).map((r) => r.error), [undefined, undefined]);
  assert.equal((await editionsOf(piece.id)).length, 1);
  assert.equal(statuses().filter((v) => v === "COMPLETED").length, 1);
  assert.ok(!statuses().includes("APPROVED"));
});

test("no answer to the hold: it is let go and nothing is sold", async () => {
  const [buyer, piece] = [await member(), await artwork()];
  const id = await buyArt(buyer, piece.id);
  square.fail = { match: /^POST \/payments$/, reply: "no answer", after: true, times: 3 };
  assert.equal((await payOrder(id, buyer, "ok")).error, PAYMENT_FAILED);
  assert.ok(statuses().every((v) => v === "CANCELED"));
  assert.equal((await orderOf(id)).status, "pending");
});

test("no answer to the charge: the order stands and the hourly check charges it", async () => {
  const [buyer, piece] = [await member(), await artwork()];
  const id = await buyArt(buyer, piece.id);
  square.fail = { match: /\/complete$/, reply: { status: 503 }, times: 3 };
  assert.deepEqual(await payOrder(id, buyer, "ok"), {});
  assert.equal((await orderOf(id)).capturedAt, null);
  await sweepOrders(Date.now() + 120_000);
  assert.ok((await orderOf(id)).capturedAt);
  assert.deepEqual(statuses(), ["COMPLETED"]);
});

test("a hold that was lost before it was charged takes the goods back", async () => {
  const [buyer, piece] = [await member(), await artwork()];
  const id = await buyArt(buyer, piece.id);
  square.fail = { match: /\/complete$/, reply: { status: 503 }, times: 3 };
  await payOrder(id, buyer, "ok");
  [...square.payments.values()][0].status = "CANCELED";
  await sweepOrders(Date.now() + 120_000);
  assert.equal((await orderOf(id)).status, "refunded");
  assert.deepEqual((await editionsOf(piece.id)).map((e) => e.status), ["void"]);
});

test("nobody can pay or see through another member's order", async () => {
  const [a, b, piece] = [await member(), await member(), await artwork()];
  const id = await buyArt(a, piece.id);
  assert.match((await payOrder(id, b, "ok")).error!, /no longer open/);
  assert.equal(square.payments.size, 0);
});

test("fine art is refused to someone who isn't a VIP, when ordering and when paying", async () => {
  const [guest, vip, piece] = [await member(false), await member(), await artwork()];
  await assert.rejects(buyArt(guest, piece.id), OrderError);
  const id = await buyArt(vip, piece.id);
  assert.match((await payOrder(id, { ...vip, isVip: false }, "ok")).error!, /VIP/);
  assert.equal(square.payments.size, 0);
});

test("tickets: one each, and a free one needs no card", async () => {
  const buyer = await member(false);
  const e = await event();
  const want = { kind: "ticket" as const, wanted: [{ ticketKind: "general" as const, quantity: 1 }], eventId: e.id };
  const [first, second] = [await startOrder(buyer, want), await startOrder(buyer, want)];
  assert.deepEqual(await payOrder(first.id, buyer, "ok"), {});
  assert.match((await payOrder(second.id, buyer, "ok")).error!, /already have a ticket/);
  assert.equal(square.payments.size, 1);

  const free = await event({ ticketSteps: [{ daysOut: 90, cents: 0 }] });
  const order = await startOrder(buyer, { ...want, eventId: free.id });
  assert.equal(order.paid, true);
  assert.equal((await db.select().from(s.tickets).where(and(eq(s.tickets.eventId, free.id), eq(s.tickets.userId, buyer.id)))).length, 1);
});

test("food is priced from the event's own menu", async () => {
  const [buyer, e, elsewhere] = [await member(false), await event(), await event()];
  const taco = await menuItem(e.id);
  const { id } = await startOrder(buyer, { kind: "food", wanted: [{ menuItemId: taco.id, quantity: 3 }], eventId: e.id });
  assert.equal((await orderOf(id)).totalCents, 1200);
  assert.deepEqual(await payOrder(id, buyer, "ok"), {});
  await assert.rejects(startOrder(buyer, { kind: "food", wanted: [{ menuItemId: taco.id, quantity: 1 }], eventId: elsewhere.id }), OrderError);
});

test("food names the vendor to get each item from", async () => {
  const [buyer, e] = [await member(false), await event()];
  const [truck] = await db.insert(s.vendors).values({ eventId: e.id, name: "Super Taco" }).returning();
  const [churros] = await db.insert(s.menuItems).values({ eventId: e.id, vendorId: truck.id, name: "Churros", category: "Food", priceCents: 500 }).returning();
  const water = await menuItem(e.id);
  const { id } = await startOrder(buyer, { kind: "food", wanted: [{ menuItemId: churros.id, quantity: 1 }, { menuItemId: water.id, quantity: 1 }], eventId: e.id });
  const vendors = (await orderLines(id)).map((line) => line.vendor).sort();
  assert.deepEqual(vendors, ["Heart Over Money", "Super Taco"]);
});

test("an auction win is paid at the winning bid, by someone who isn't a VIP", async () => {
  const [buyer, e] = [await member(false), await event()];
  const l = await lot(e.id, { status: "sold", buyerId: buyer.id, soldCents: 12300 });
  const [order] = await db.insert(s.orders).values({ userId: buyer.id, kind: "lot", status: "pending", owed: true, totalCents: 12300, eventId: e.id }).returning();
  await db.insert(s.orderItems).values({ orderId: order.id, label: l.title, lotId: l.id, unitPriceCents: 12300 });
  assert.deepEqual(await payOrder(order.id, buyer, "ok"), {});
  assert.equal([...square.payments.values()][0].amount_money.amount, 12300);
});

test("a refund goes back once, and what was sold is taken back", async () => {
  const [buyer, e] = [await member(), await event()];
  const l = await lot(e.id);
  const { id } = await startOrder(buyer, { kind: "lot", wanted: [{ lotId: l.id, quantity: 1 }], eventId: e.id });
  await payOrder(id, buyer, "ok");
  const order = await orderOf(id);
  await returnMoney(order, "asked");
  await returnMoney(order, "asked");
  assert.deepEqual([...square.refunds.values()], [{ payment_id: order.paymentId, amount: 9000 }]);
  await db.transaction((tx) => takeBack(tx, id, "Refunded"));
  assert.equal((await db.select().from(s.lots).where(eq(s.lots.id, l.id)))[0].status, "open");
});

test("the hourly check clears abandoned orders and keeps unpaid auction wins", async () => {
  const [buyer, piece] = [await member(), await artwork()];
  const id = await buyArt(buyer, piece.id);
  const [owed] = await db.insert(s.orders).values({ userId: buyer.id, kind: "lot", status: "pending", owed: true, totalCents: 1 }).returning();
  const old = new Date(Date.now() - 2 * 86_400_000);
  await db.update(s.orders).set({ createdAt: old }).where(eq(s.orders.userId, buyer.id));
  await sweepOrders();
  assert.equal(await orderOf(id), undefined);
  assert.ok(await orderOf(owed.id));
});
