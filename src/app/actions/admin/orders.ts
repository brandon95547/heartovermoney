"use server";

// Orders: handing them over or shipping them, and refunds, which give
// the money back to the card through Square. A refund takes the order off
// the scoreboard, retires its numbered pieces (their numbers are never reused), puts a
// bought-outright auction lot back up, and cancels a ticket not yet used at the door.
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import type { AdminState } from "@/components/admin-form";
import { AdminError, adminActor, audit } from "@/lib/admin";
import { isUuid, text } from "@/lib/admin-forms";
import { attempt, refreshSite } from "@/lib/admin-run";
import { money } from "@/lib/format";
import { takeBack } from "@/lib/payments/goods";
import { returnMoney } from "@/lib/payments/orders";

export async function fulfillOrder(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const id = form.get("id");
    if (!isUuid(id)) throw new AdminError("That order no longer exists.");
    const tracking = text(form, "tracking", 80);
    const [o] = await db.update(s.orders).set({ fulfilledAt: new Date(), trackingNumber: tracking })
      .where(and(eq(s.orders.id, id), eq(s.orders.status, "paid"), isNull(s.orders.fulfilledAt)))
      .returning({ fulfillment: s.orders.fulfillment, totalCents: s.orders.totalCents });
    if (!o) throw new AdminError("This order was already handed over, shipped or refunded.");
    await audit(admin.id, o.fulfillment === "ship" ? "shipped the order" : "handed over the order", id.slice(0, 8), tracking ? `tracking ${tracking}` : "");
    refreshSite();
    return { ok: o.fulfillment === "ship" ? "Marked shipped." : "Marked handed over." };
  });
}

export async function refundOrder(_: AdminState, form: FormData): Promise<AdminState> {
  return attempt(async () => {
    const admin = await adminActor();
    const id = form.get("id");
    const reason = text(form, "reason", 300);
    if (!isUuid(id)) throw new AdminError("That order no longer exists.");
    if (!reason) throw new AdminError("Say why it's refunded, for the record.");
    const total = await db.transaction(async (tx) => {
      const [o] = await tx.update(s.orders).set({ status: "refunded", refundedAt: new Date() })
        .where(and(eq(s.orders.id, id), eq(s.orders.status, "paid"))).returning({ id: s.orders.id, paymentId: s.orders.paymentId, totalCents: s.orders.totalCents });
      if (!o) throw new AdminError("This order isn't paid, or was already refunded.");
      const [used] = await tx.select({ id: s.tickets.id }).from(s.tickets).where(and(eq(s.tickets.orderId, id), isNotNull(s.tickets.checkedInAt))).limit(1);
      if (used) throw new AdminError("This ticket was already used at the door.");
      await takeBack(tx, id, `Refunded: ${reason}`);
      // Last, so nothing above can fail once the money has gone back. If Square refuses, all of
      // it is undone; asking Square again for the same order never refunds twice.
      await returnMoney(o, reason);
      return o.totalCents;
    });
    await audit(admin.id, "refunded the order", id.slice(0, 8), `${money(total, { cents: true })} · ${reason}`);
    refreshSite();
    return { ok: "Refunded." };
  });
}

// An auction's winner who never pays: the sale is undone and the lot opens again.
export async function cancelUnpaidOrder(_: AdminState, form: FormData): Promise<AdminState> {
  const result = await attempt(async () => {
    const admin = await adminActor();
    const id = form.get("id");
    const reason = text(form, "reason", 300);
    if (!isUuid(id)) throw new AdminError("That order no longer exists.");
    if (!reason) throw new AdminError("Say why it's cancelled, for the record.");
    await db.transaction(async (tx) => {
      const [o] = await tx.select({ id: s.orders.id }).from(s.orders)
        .where(and(eq(s.orders.id, id), eq(s.orders.status, "pending"), eq(s.orders.owed, true))).limit(1).for("update");
      if (!o) throw new AdminError("This order was paid or cancelled in the meantime.");
      await takeBack(tx, id, `Cancelled: ${reason}`);
      await tx.delete(s.orders).where(eq(s.orders.id, id));
    });
    await audit(admin.id, "cancelled the unpaid order", id.slice(0, 8), reason);
    refreshSite();
    return { ok: "Cancelled." };
  });
  if (result?.ok) redirect("/admin/orders");
  return result;
}
