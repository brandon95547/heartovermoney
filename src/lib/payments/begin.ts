// What every Buy button's action ends with: start the order, then go on to its pay page (or
// straight to the order when there's nothing to pay). A refusal is the form's message.
import "server-only";
import { redirect } from "next/navigation";
import { type Buyer, OrderError } from "@/lib/payments/goods";
import { startOrder } from "@/lib/payments/orders";

export async function beginOrder(buyer: Buyer, start: Parameters<typeof startOrder>[1]): Promise<{ error: string }> {
  let order: { id: string; paid: boolean };
  try {
    order = await startOrder(buyer, start);
  } catch (err) {
    if (err instanceof OrderError) return { error: err.message };
    throw err;
  }
  redirect(order.paid ? `/orders/${order.id}` : `/orders/${order.id}/pay`);
}
