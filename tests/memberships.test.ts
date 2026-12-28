import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { eq } from "drizzle-orm";
import { type FakeSub, addInvoice, square } from "./fake-square";
import { member } from "./fixtures";
import { db, schema as s } from "@/db";
import { CARD_DECLINED } from "@/lib/payments/orders";
import { cancelMembership, changeCard, changeTier, getMembership, joinTier, keepMembership, stopCharges, sweepMemberships } from "@/lib/payments/memberships";

const tierOf = async (id: string) => (await db.select().from(s.users).where(eq(s.users.id, id)))[0].membershipTier;
const rowOf = async (id: string) => (await db.select().from(s.subscriptions).where(eq(s.subscriptions.userId, id)))[0];
const monthsOf = (id: string) => db.select().from(s.orders).where(eq(s.orders.userId, id));
const subOf = async (id: string) => square.subs.get((await rowOf(id)).subscriptionId!)!;
const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
const DAYS_OLD = new Date(Date.now() - 3 * 86_400_000);

async function joined() {
  const m = await member(false);
  assert.deepEqual(await joinTier(m, "supporter", "ok"), {});
  return { m, sub: await subOf(m.id) };
}
// The hourly check, as if this member hadn't been looked at for days.
async function check(userId: string) {
  await db.update(s.subscriptions).set({ updatedAt: DAYS_OLD }).where(eq(s.subscriptions.userId, userId));
  await sweepMemberships();
}
function renew(sub: FakeSub, paid: boolean) {
  sub.charged_through_date = day(60);
  return addInvoice(sub, paid);
}

const logged = console.error;
beforeEach(() => { console.error = () => {}; square.fail = null; });
afterEach(() => { console.error = logged; });

// Each test has its own member, so they can wait on their first payments at the same time.
describe("memberships", { concurrency: true }, () => {
  test("joining gives the tier once the first month is paid, and records it", async () => {
    const { m } = await joined();
    assert.equal(await tierOf(m.id), "supporter");
    assert.deepEqual((await monthsOf(m.id)).map((o) => [o.kind, o.status, o.totalCents]), [["membership", "paid", 1000]]);
    assert.match((await joinTier(m, "supporter", "ok")).error!, /already have/);
  });

  test("a card refused on the first charge gives no tier and leaves nothing to charge", async () => {
    const m = await member(false);
    assert.equal((await joinTier(m, "supporter", "saves-but-declines")).error, CARD_DECLINED);
    assert.equal(await tierOf(m.id), null);
    const sub = await subOf(m.id);
    assert.ok(sub.canceled_date);
    assert.equal(square.invoices.get(sub.invoice_ids[0])!.status, "CANCELED");
    assert.deepEqual(await joinTier(m, "supporter", "ok"), {});
  });

  test("a card that can't be saved is refused at once", async () => {
    const m = await member(false);
    assert.equal((await joinTier(m, "supporter", "declined")).error, CARD_DECLINED);
    assert.equal(await getMembership(m.id), null);
  });

  test("each renewal is recorded once", async () => {
    const { m, sub } = await joined();
    renew(sub, true);
    await check(m.id);
    await check(m.id);
    assert.equal((await monthsOf(m.id)).length, 2);
    assert.equal((await rowOf(m.id)).paidThrough, day(60));
  });

  test("an unpaid renewal keeps the tier for a week, then ends it", async () => {
    const { m, sub } = await joined();
    const invoice = renew(sub, false);
    await db.update(s.subscriptions).set({ paidThrough: day(-3) }).where(eq(s.subscriptions.userId, m.id));
    await check(m.id);
    const row = await rowOf(m.id);
    assert.deepEqual([row.status, row.openInvoiceUrl, await tierOf(m.id)], ["past_due", "https://square.test/pay", "supporter"]);
    await db.update(s.subscriptions).set({ paidThrough: day(-8) }).where(eq(s.subscriptions.userId, m.id));
    await check(m.id);
    assert.equal(await tierOf(m.id), null);
    assert.equal(invoice.status, "CANCELED");
    assert.ok(sub.canceled_date);
  });

  test("cancelling keeps what was paid for, can be undone, and ends on its date", async () => {
    const { m, sub } = await joined();
    assert.deepEqual(await cancelMembership(m.id), {});
    assert.equal((await rowOf(m.id)).endsOn, day(30));
    assert.equal(await tierOf(m.id), "supporter");
    assert.deepEqual(await keepMembership(m.id), {});
    assert.equal((await rowOf(m.id)).endsOn, null);
    await cancelMembership(m.id);
    sub.status = "CANCELED";
    sub.charged_through_date = day(-1);
    await check(m.id);
    assert.equal(await tierOf(m.id), null);
  });

  test("another tier starts with the next payment, and can be called off", async () => {
    const { m, sub } = await joined();
    assert.deepEqual(await changeTier(m.id, "mission_partner"), {});
    assert.deepEqual([(await rowOf(m.id)).nextTier, await tierOf(m.id)], ["mission_partner", "supporter"]);
    assert.deepEqual(await changeTier(m.id, "supporter"), {});
    assert.deepEqual([(await rowOf(m.id)).nextTier, sub.actions.length], [null, 0]);
    await changeTier(m.id, "mission_partner");
    Object.assign(sub, { plan_variation_id: "plan-mission_partner", actions: [] });
    renew(sub, true);
    await check(m.id);
    assert.deepEqual([await tierOf(m.id), (await rowOf(m.id)).nextTier], ["mission_partner", null]);
  });

  test("a new card is the one charged from then on", async () => {
    const { m, sub } = await joined();
    const before = sub.card_id;
    assert.deepEqual(await changeCard(m.id, "ok"), {});
    assert.notEqual(sub.card_id, before);
    assert.equal((await rowOf(m.id)).cardId, sub.card_id);
    assert.equal((await changeCard((await member(false)).id, "ok")).error, "You don't have a paid membership to change.");
  });

  test("a tier set by the team stops the charges and isn't taken away later", async () => {
    const { m, sub } = await joined();
    await stopCharges(m.id);
    await db.update(s.users).set({ membershipTier: "mission_partner" }).where(eq(s.users.id, m.id));
    assert.ok(sub.canceled_date);
    await sweepMemberships();
    assert.equal(await tierOf(m.id), "mission_partner");
    assert.deepEqual(await cancelMembership(m.id), {});
    assert.equal(await tierOf(m.id), null);
  });
});
