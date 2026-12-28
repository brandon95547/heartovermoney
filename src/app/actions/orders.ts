"use server";

// Paying for an order that was started from the shop, an event, the auctions or a won lot.
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import type { CardState } from "@/components/card-form";
import { isUuid } from "@/lib/admin-forms";
import { requireUser } from "@/lib/dal";
import { payOrder } from "@/lib/payments/orders";

export async function pay(_: CardState, form: FormData): Promise<CardState> {
  const id = form.get("id");
  const token = form.get("token");
  if (!isUuid(id)) return { error: "That order no longer exists." };
  const user = await requireUser(`/orders/${id}/pay`);
  if (typeof token !== "string" || !token) return { error: "Enter your card's details." };
  const { error } = await payOrder(id, user, token);
  if (error) {
    // The price may have moved, so the page shows the order as it is now.
    revalidatePath(`/orders/${id}/pay`);
    return { error };
  }
  revalidatePath("/", "layout");
  const [ticket] = await db.select({ slug: s.events.slug }).from(s.orders).innerJoin(s.events, eq(s.events.id, s.orders.eventId))
    .where(and(eq(s.orders.id, id), eq(s.orders.kind, "ticket"))).limit(1);
  redirect(ticket ? `/events/${ticket.slug}/tickets` : `/orders/${id}`);
}
