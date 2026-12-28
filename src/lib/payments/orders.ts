// Orders from choosing to paid. A Buy button starts a pending order; its pay page pays it: the
// card is held, the goods are handed over and the order marked paid in one transaction, and only
// then is the card charged. Whatever goes wrong before that lets the hold go, so nobody is
// charged for something they didn't get (docs/adr/0001-square-payments.md). Server-only.
import "server-only";
import { randomUUID } from "node:crypto";
import { and, eq, isNotNull, isNull, lt } from "drizzle-orm";
import { type Tx, db, schema as s } from "@/db";
import { money } from "@/lib/format";
import { type Buyer, GOODS, type GoodsKind, OrderError, type Wanted, takeBack } from "@/lib/payments/goods";
import { type Payment, SquareError, capturePayment, getPayment, holdPayment, refundPayment, releaseByKey, releasePayment } from "@/lib/payments/square";

export const CARD_DECLINED = "Your card was declined. Check its details or try another card. You weren't charged.";
export const PAYMENT_FAILED = "The payment didn't go through, and you weren't charged. Try again in a moment.";

type Start = {
  kind: GoodsKind; wanted: Wanted[]; eventId?: string; fulfillment?: "pickup" | "ship"; shipAddress?: string | null;
};

// Records what someone wants to buy, at today's price, and returns its id. Nothing is set aside
// for them until they pay. Something free is theirs at once.
export async function startOrder(buyer: Buyer, start: Start): Promise<{ id: string; paid: boolean }> {
  return db.transaction(async (tx) => {
    const eventId = start.eventId ?? null;
    const prices = await GOODS[start.kind].price(tx, eventId, start.wanted, buyer, false);
    const totalCents = start.wanted.reduce((t, w, i) => t + prices[i].cents * w.quantity, 0);
    const [order] = await tx.insert(s.orders).values({
      userId: buyer.id, kind: start.kind, status: "pending", totalCents, eventId,
      fulfillment: start.fulfillment ?? null, shipAddress: start.shipAddress ?? null,
    }).returning({ id: s.orders.id });
    await tx.insert(s.orderItems).values(start.wanted.map((w, i) => ({ ...w, orderId: order.id, label: prices[i].label, unitPriceCents: prices[i].cents })));
    if (totalCents > 0) return { id: order.id, paid: false };
    await settle(tx, order.id, buyer, null);
    return { id: order.id, paid: true };
  });
}

// Today's price for a pending order. When it has moved since the order was started, the order
// takes the new one and the buyer is told, rather than being charged a figure they didn't see.
async function reprice(tx: Tx, orderId: string, buyer: Buyer, lock: boolean): Promise<string | null> {
  const [order] = await tx.select().from(s.orders).where(eq(s.orders.id, orderId)).limit(1);
  if (order.owed) return null;
  const items = await tx.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId));
  const prices = await GOODS[order.kind as GoodsKind].price(tx, order.eventId, items, buyer, lock);
  if (items.every((item, i) => item.unitPriceCents === prices[i].cents)) return null;
  for (const [i, item] of items.entries()) {
    await tx.update(s.orderItems).set({ unitPriceCents: prices[i].cents }).where(eq(s.orderItems.id, item.id));
  }
  const totalCents = items.reduce((t, item, i) => t + prices[i].cents * item.quantity, 0);
  await tx.update(s.orders).set({ totalCents }).where(eq(s.orders.id, orderId));
  return `The price has changed. The total is now ${money(totalCents, { cents: true })}. Nothing was charged; pay again to accept it.`;
}

async function settle(tx: Tx, orderId: string, buyer: Buyer, payment: Payment | null) {
  const [order] = await tx.update(s.orders).set({
    status: "paid", createdAt: new Date(), paymentId: payment?.id, cardLabel: payment?.cardLabel, receiptUrl: payment?.receiptUrl,
  }).where(eq(s.orders.id, orderId)).returning();
  if (order.owed) return;
  const items = await tx.select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId));
  await GOODS[order.kind as GoodsKind].handOver(tx, order, items, buyer);
}

// Pays a pending order with the card behind `token` (made by Square's form in the browser).
export async function payOrder(orderId: string, buyer: Buyer, token: string): Promise<{ error?: string }> {
  const mine = and(eq(s.orders.id, orderId), eq(s.orders.userId, buyer.id));
  try {
    const [order] = await db.select().from(s.orders).where(mine).limit(1);
    if (!order) return { error: "This order is no longer open. Start again from the page you were buying on." };
    if (order.status === "paid") return {};
    if (order.status !== "pending") return { error: "This order was refunded." };
    const changed = await db.transaction((tx) => reprice(tx, orderId, buyer, false));
    if (changed) return { error: changed };

    const payment = await hold(order, buyer, token);
    try {
      const late = await db.transaction(async (tx) => {
        const [now] = await tx.select({ status: s.orders.status, totalCents: s.orders.totalCents }).from(s.orders).where(mine).limit(1).for("update");
        if (!now) throw new OrderError("This order is no longer open.");
        // Paid from another tab in the meantime: this card isn't needed.
        if (now.status !== "pending") return { error: undefined };
        const moved = await reprice(tx, orderId, buyer, true);
        if (moved || now.totalCents !== payment.cents) return { error: moved ?? "The price has changed. Check the total and pay again." };
        await settle(tx, orderId, buyer, payment);
        return null;
      });
      if (late) {
        await letGo(payment.id);
        return late;
      }
    } catch (err) {
      await letGo(payment.id);
      throw err;
    }
    // From here on the order stands. If Square doesn't answer now, the hourly check charges it.
    await captureOrder(orderId, payment.id).catch((err) => console.error(`[payments] order ${orderId} is paid but not charged yet:`, err));
    return {};
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    if (!(err instanceof SquareError)) throw err;
    console.error(`[payments] order ${orderId}:`, err.message);
    return { error: err.declined ? CARD_DECLINED : PAYMENT_FAILED };
  }
}

async function hold(order: typeof s.orders.$inferSelect, buyer: Buyer, token: string) {
  const key = randomUUID();
  try {
    const payment = await holdPayment({ key, token, cents: order.totalCents, orderId: order.id, email: buyer.email, note: `Heart Over Money order ${order.id.slice(0, 8)}` });
    if (payment.status !== "APPROVED") throw new SquareError(402, [{ code: payment.status }], "hold");
    return payment;
  } catch (err) {
    if (err instanceof SquareError && err.unknown) await releaseByKey(key).catch((e) => console.error("[payments] hold not released; Square drops it within a day:", e));
    throw err;
  }
}

const letGo = (paymentId: string) =>
  releasePayment(paymentId).catch((err) => console.error(`[payments] hold ${paymentId} not released; Square drops it within a day:`, err));

async function captureOrder(orderId: string, paymentId: string) {
  let payment: Payment;
  try {
    payment = await capturePayment(paymentId);
  } catch (err) {
    if (!(err instanceof SquareError) || err.unknown) throw err;
    // Refused: either it was charged already, or the hold is gone.
    payment = await getPayment(paymentId);
    if (payment.status === "APPROVED") throw err;
  }
  if (payment.status === "COMPLETED") {
    await db.update(s.orders).set({ capturedAt: new Date(), receiptUrl: payment.receiptUrl }).where(eq(s.orders.id, orderId));
    return;
  }
  console.error(`[payments] order ${orderId} was never charged (${payment.status}); it is taken back`);
  await db.transaction(async (tx) => {
    // Already refunded by an admin in the meantime: its goods may have been sold again.
    const [order] = await tx.update(s.orders).set({ status: "refunded", refundedAt: new Date() })
      .where(and(eq(s.orders.id, orderId), eq(s.orders.status, "paid"))).returning({ id: s.orders.id });
    if (order) await takeBack(tx, orderId, "The payment was never completed");
  });
}

// Gives an order's money back to its card. Safe to repeat: the same order is refunded once.
export async function returnMoney(order: { id: string; paymentId: string | null }, reason: string) {
  if (!order.paymentId) return;
  const payment = await getPayment(order.paymentId);
  if (payment.status === "APPROVED") await releasePayment(payment.id);
  else if (payment.status === "COMPLETED") await refundPayment({ key: `refund-${order.id}`, paymentId: payment.id, cents: payment.cents, reason });
}

const DAY = 86_400_000;

// The hourly check: charges orders whose charge didn't go through straight away, and clears
// orders nobody paid for within a day (an auction win stays until it's paid or cancelled).
export async function sweepOrders(now = Date.now()) {
  const uncharged = await db.select({ id: s.orders.id, paymentId: s.orders.paymentId }).from(s.orders)
    .where(and(eq(s.orders.status, "paid"), isNotNull(s.orders.paymentId), isNull(s.orders.capturedAt), lt(s.orders.createdAt, new Date(now - 60_000))));
  for (const o of uncharged) {
    await captureOrder(o.id, o.paymentId!).catch((err) => console.error(`[payments] order ${o.id} still isn't charged:`, err));
  }
  await db.delete(s.orders).where(and(eq(s.orders.status, "pending"), eq(s.orders.owed, false), lt(s.orders.createdAt, new Date(now - DAY))));
}
