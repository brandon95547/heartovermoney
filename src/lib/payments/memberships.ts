// Monthly memberships. Square charges the saved card each month; this keeps the member's tier in
// step with what Square says was paid. A tier is given only for a paid invoice, never for a
// subscription that merely exists, and one that can't be charged ends after a week's grace.
// Square is asked rather than listened to (no webhooks): on the member's own page, and by the
// hourly check (docs/adr/0001-square-payments.md). Server-only.
import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, lt, lte, ne, or } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { TIERS, type TierId } from "@/lib/membership";
import { lockSeats, seatProblem } from "@/lib/membership-seats";
import { planFor, tierOfPlan } from "@/lib/payments/config";
import { CARD_DECLINED, PAYMENT_FAILED } from "@/lib/payments/orders";
import * as square from "@/lib/payments/square";

export type Membership = typeof s.subscriptions.$inferSelect;
type Member = { id: string; email: string; displayName: string };
type Result = { error?: string };

const DAY = 86_400_000;
const GRACE_DAYS = 7;
// How long a first charge gets before an unpaid invoice counts as a refused card: Square makes
// the invoice first and charges it a moment later.
const FIRST_CHARGE_MS = 8_000;
const JOIN_WAIT_MS = 14_000;

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mine = (userId: string) => eq(s.subscriptions.userId, userId);

async function live(userId: string): Promise<Membership | null> {
  const [row] = await db.select().from(s.subscriptions).where(and(mine(userId), ne(s.subscriptions.status, "ended"))).limit(1);
  return row ?? null;
}

// The member's paid membership, or null. One still being settled is checked with Square first.
export async function getMembership(userId: string): Promise<Membership | null> {
  const row = await live(userId);
  if (!row || row.status === "active") return row;
  try {
    await sync(row);
  } catch (err) {
    console.error(`[payments] membership of ${userId} not checked:`, err);
  }
  return live(userId);
}

// What the member is told when Square refuses or doesn't answer.
function problem(userId: string, err: unknown, unanswered = "That didn't go through. Try again in a moment."): Result {
  if (!(err instanceof square.SquareError)) throw err;
  console.error(`[payments] membership of ${userId}:`, err.message);
  return { error: err.declined ? CARD_DECLINED : unanswered };
}

// Starts a membership with the card behind `token`. `waiting` means Square hasn't confirmed the
// first charge yet; the tier follows once it does.
export async function joinTier(member: Member, tier: TierId, token: string): Promise<Result & { waiting?: boolean }> {
  const plan = planFor(tier);
  const refused = await db.transaction(async (tx) => {
    await lockSeats(tx);
    const [row] = await tx.select().from(s.subscriptions).where(mine(member.id)).limit(1);
    if (row && row.status !== "ended") return "You already have a membership. Change it on the Membership page.";
    const [user] = await tx.select({ tier: s.users.membershipTier }).from(s.users).where(eq(s.users.id, member.id)).limit(1);
    const full = await seatProblem(tier, user.tier, tx);
    if (full) return full;
    const fresh = { status: "pending", tier, nextTier: null, cardId: null, cardLabel: null, subscriptionId: null, paidThrough: null, endsOn: null, openInvoiceUrl: null, updatedAt: new Date() } as const;
    await tx.insert(s.subscriptions).values({ userId: member.id, ...fresh }).onConflictDoUpdate({ target: s.subscriptions.userId, set: fresh });
    return null;
  });
  if (refused) return { error: refused };

  let asked = false;
  try {
    const row = (await live(member.id))!;
    const customerId = row.customerId ?? await square.createCustomer({ key: `customer-${member.id}`, userId: member.id, email: member.email, name: member.displayName });
    await db.update(s.subscriptions).set({ customerId }).where(mine(member.id));
    const card = await square.saveCard({ key: randomUUID(), token, customerId });
    await db.update(s.subscriptions).set({ cardId: card.id, cardLabel: card.label }).where(mine(member.id));
    asked = true;
    const sub = await square.createSubscription({ key: randomUUID(), plan, customerId, cardId: card.id });
    await db.update(s.subscriptions).set({ subscriptionId: sub.id, updatedAt: new Date() }).where(mine(member.id));
  } catch (err) {
    // No answer to the request itself: it may have worked, so the check looks for it in Square.
    if (asked && err instanceof square.SquareError && err.unknown) return { waiting: true };
    await db.update(s.subscriptions).set({ status: "ended" }).where(mine(member.id));
    return problem(member.id, err, PAYMENT_FAILED);
  }

  for (const until = Date.now() + JOIN_WAIT_MS; Date.now() < until;) {
    await wait(1_000);
    const row = await getMembership(member.id);
    if (!row) return { error: CARD_DECLINED };
    if (row.status !== "pending") return {};
  }
  return { waiting: true };
}

async function active(userId: string) {
  const row = await live(userId);
  return row?.subscriptionId && row.status !== "pending" ? { ...row, subscriptionId: row.subscriptionId } : null;
}

const NONE: Result = { error: "You don't have a paid membership to change." };

// Moves to another tier at the next renewal. Choosing the tier they're on calls the move off.
export async function changeTier(userId: string, tier: TierId): Promise<Result> {
  const row = await active(userId);
  if (!row) return NONE;
  if (row.endsOn) return { error: "Your membership is ending. Choose to keep it first." };
  if (row.status === "past_due") return { error: "Pay this month's membership first." };
  if (tier === (row.nextTier ?? row.tier)) return {};
  const full = await db.transaction(async (tx) => {
    await lockSeats(tx);
    const taken = await seatProblem(tier, row.tier, tx);
    if (!taken) await tx.update(s.subscriptions).set({ nextTier: tier === row.tier ? null : tier }).where(mine(userId));
    return taken;
  });
  if (full) return { error: full };
  try {
    const sub = await square.getSubscription(row.subscriptionId);
    for (const a of sub.actions ?? []) if (a.type === "SWAP_PLAN") await square.deleteAction(sub.id, a.id);
    if (tier !== row.tier) await square.swapPlan(sub.id, planFor(tier));
    return {};
  } catch (err) {
    return problem(userId, err);
  } finally {
    await syncQuietly(userId);
  }
}

// Stops the next charge. What was paid for lasts to its end.
export async function cancelMembership(userId: string): Promise<Result> {
  const row = await active(userId);
  if (!row) {
    if (await live(userId)) return { error: "Your first payment is still going through. Try again in a minute." };
    // A tier the team gave by hand: nothing is charged, so it can end now.
    await db.update(s.users).set({ membershipTier: null, membershipSince: null }).where(eq(s.users.id, userId));
    return {};
  }
  if (row.endsOn) return {};
  try {
    await square.cancelSubscription(row.subscriptionId);
    return {};
  } catch (err) {
    return problem(userId, err);
  } finally {
    await syncQuietly(userId);
  }
}

export async function keepMembership(userId: string): Promise<Result> {
  const row = await active(userId);
  if (!row) return NONE;
  if (!row.endsOn) return {};
  try {
    await square.keepSubscription(row.subscriptionId);
    return {};
  } catch (err) {
    return problem(userId, err);
  } finally {
    await syncQuietly(userId);
  }
}

export async function changeCard(userId: string, token: string): Promise<Result> {
  const row = await active(userId);
  if (!row?.customerId) return NONE;
  try {
    const card = await square.saveCard({ key: randomUUID(), token, customerId: row.customerId });
    await square.setSubscriptionCard(row.subscriptionId, card.id);
    await db.update(s.subscriptions).set({ cardId: card.id, cardLabel: card.label }).where(mine(userId));
    if (row.cardId) await square.removeCard(row.cardId).catch((err) => console.error("[payments] old card not removed:", err));
    return {};
  } catch (err) {
    return problem(userId, err);
  }
}

// An admin sets the tier by hand, so nothing more is charged for the old one. Throws, and
// changes nothing, when Square can't be told.
export async function stopCharges(userId: string) {
  const row = await live(userId);
  if (!row) return;
  if (!row.subscriptionId) throw new square.SquareError(0, [{ code: "FIRST_PAYMENT_PENDING" }], "membership");
  await closeInSquare(await square.getSubscription(row.subscriptionId));
  await db.update(s.subscriptions).set({ status: "ended" }).where(mine(userId));
}

// Square ends a subscription only at the close of its month, so its unpaid invoice is
// cancelled too: nothing is left that could still be charged.
async function closeInSquare(sub: square.Subscription) {
  if ((sub.status === "ACTIVE" || sub.status === "PENDING") && !sub.canceled_date) await square.cancelSubscription(sub.id);
  const latest = sub.invoice_ids?.[0] && await square.getInvoice(sub.invoice_ids[0]);
  if (latest && ["UNPAID", "SCHEDULED", "PARTIALLY_PAID"].includes(latest.status)) await square.cancelInvoice(latest);
}

// Each paid month is an order, so it shows with the member's purchases and can be refunded.
async function recordInvoice(userId: string, invoice: square.Invoice) {
  const payment = await square.paymentOfOrder(invoice.orderId);
  if (!payment) throw new Error(`invoice ${invoice.id} is paid but has no payment yet`);
  await db.transaction(async (tx) => {
    const [order] = await tx.insert(s.orders).values({
      userId, kind: "membership", status: "paid", totalCents: invoice.cents, invoiceId: invoice.id,
      paymentId: payment.id, capturedAt: new Date(), cardLabel: payment.cardLabel, receiptUrl: payment.receiptUrl,
    }).onConflictDoNothing().returning({ id: s.orders.id });
    if (!order) return;
    const tier = TIERS.find((t) => t.cents === invoice.cents);
    await tx.insert(s.orderItems).values({ orderId: order.id, label: `${tier?.name ?? "Membership"} · one month`, unitPriceCents: invoice.cents });
  });
}

// The newest invoice, after recording every paid one not recorded yet.
async function readInvoices(userId: string, ids: string[]) {
  const known = ids.length ? new Set((await db.select({ id: s.orders.invoiceId }).from(s.orders).where(inArray(s.orders.invoiceId, ids))).map((o) => o.id)) : new Set();
  let latest: { status: string; url: string | null } | null = ids.length && known.has(ids[0]) ? { status: "PAID", url: null } : null;
  for (const id of ids) {
    if (known.has(id)) continue;
    const invoice = await square.getInvoice(id);
    if (id === ids[0]) latest = invoice;
    if (invoice.status === "PAID") await recordInvoice(userId, invoice);
  }
  return latest;
}

async function end(row: Membership, sub: square.Subscription) {
  await closeInSquare(sub);
  await db.transaction(async (tx) => {
    const [ended] = await tx.update(s.subscriptions).set({ status: "ended", nextTier: null, openInvoiceUrl: null, updatedAt: new Date() })
      .where(and(mine(row.userId), eq(s.subscriptions.subscriptionId, sub.id), ne(s.subscriptions.status, "ended"))).returning({ userId: s.subscriptions.userId });
    // A first charge that failed never gave the tier, so there's none to take away.
    if (ended && row.status !== "pending") await tx.update(s.users).set({ membershipTier: null, membershipSince: null }).where(eq(s.users.id, row.userId));
  });
}

// Brings a member's row and tier in step with Square.
async function sync(row: Membership) {
  const age = Date.now() - row.updatedAt.getTime();
  if (!row.subscriptionId) {
    if (age < 60_000) return;
    // Joining stopped halfway: take up the subscription if Square made one, or let the seat go.
    const found = row.customerId ? (await square.findSubscriptions(row.customerId)).find((f) => f.status === "ACTIVE" && !f.canceled_date) : undefined;
    await db.update(s.subscriptions).set(found ? { subscriptionId: found.id } : { status: "ended" }).where(and(mine(row.userId), eq(s.subscriptions.status, "pending")));
    return;
  }
  const sub = await square.getSubscription(row.subscriptionId);
  const latest = await readInvoices(row.userId, sub.invoice_ids ?? []);
  const paid = latest?.status === "PAID";
  const over = ["CANCELED", "DEACTIVATED", "COMPLETED"].includes(sub.status);
  const today = day(Date.now());
  // Square's date moves on with each invoice, paid or not, so it's taken only once it is paid.
  const paidThrough = paid ? sub.charged_through_date ?? row.paidThrough : row.paidThrough;

  if (row.status === "pending" && !paid) {
    if (over || (latest?.status === "UNPAID" && age > FIRST_CHARGE_MS)) await end(row, sub);
    return;
  }
  const endsOn = over || sub.canceled_date ? paidThrough : null;
  const graceOver = !paid && (paidThrough ?? "") < day(Date.now() - GRACE_DAYS * DAY);
  if ((endsOn ?? "9999") < today || (over && !paidThrough) || graceOver) return end(row, sub);

  const tier = tierOfPlan(TIERS, sub.plan_variation_id) ?? row.tier;
  const swap = sub.actions?.find((a) => a.type === "SWAP_PLAN")?.new_plan_variation_id;
  await db.transaction(async (tx) => {
    const [kept] = await tx.update(s.subscriptions).set({
      status: paid ? "active" : "past_due", tier, nextTier: swap ? tierOfPlan(TIERS, swap) : null, paidThrough, endsOn,
      openInvoiceUrl: paid ? null : latest?.url ?? null, updatedAt: new Date(),
    }).where(and(mine(row.userId), eq(s.subscriptions.subscriptionId, sub.id), ne(s.subscriptions.status, "ended"))).returning({ userId: s.subscriptions.userId });
    if (!kept) return;
    const [user] = await tx.select({ tier: s.users.membershipTier, since: s.users.membershipSince }).from(s.users).where(eq(s.users.id, row.userId)).limit(1);
    if (user.tier !== tier) await tx.update(s.users).set({ membershipTier: tier, membershipSince: user.since ?? new Date() }).where(eq(s.users.id, row.userId));
  });
}

async function syncQuietly(userId: string) {
  const row = await live(userId);
  if (row) await sync(row).catch((err) => console.error(`[payments] membership of ${userId} not checked:`, err));
}

// The hourly check: memberships still settling, due for renewal, or not looked at for a day.
export async function sweepMemberships(now = Date.now()) {
  const due = await db.select({ userId: s.subscriptions.userId }).from(s.subscriptions).where(or(
    inArray(s.subscriptions.status, ["pending", "past_due"]),
    and(eq(s.subscriptions.status, "active"), or(lte(s.subscriptions.paidThrough, day(now + DAY)), lt(s.subscriptions.updatedAt, new Date(now - DAY)))),
  ));
  for (const { userId } of due) await syncQuietly(userId);
}

