// Paying for an order: what it holds, its total and the card form. Every purchase ends here.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { pay } from "@/app/actions/orders";
import { CardForm } from "@/components/card-form";
import { OrderLines } from "@/components/order-lines";
import { PageHeader, Skeleton } from "@/components/ui";
import { requireUser } from "@/lib/dal";
import { money } from "@/lib/format";
import { cardFormConfig } from "@/lib/payments/config";
import { getOwnOrder } from "@/lib/queries";

export const metadata: Metadata = { title: "Pay" };

export default function PayPage(props: PageProps<"/orders/[id]/pay">) {
  return (
    <main>
      <PageHeader title="Pay" back="/profile" />
      <Suspense fallback={<Skeleton className="m-5 h-96" />}><Payment params={props.params} /></Suspense>
    </main>
  );
}

async function Payment({ params }: { params: PageProps<"/orders/[id]/pay">["params"] }) {
  const { id } = await params;
  const user = await requireUser(`/orders/${id}/pay`);
  const found = await getOwnOrder(id, user.id);
  if (!found) notFound();
  const { order, items } = found;
  if (order.status !== "pending") redirect(`/orders/${id}`);
  return (
    <div className="space-y-6 p-5">
      {order.owed && <p className="rounded-md bg-vip/10 p-3 text-sm text-vip">You won this at the auction. Pay for it here, then collect it at the event.</p>}
      <OrderLines items={items} totalCents={order.totalCents} />
      {order.fulfillment === "ship" && <p className="text-sm">Shipping to: {order.shipAddress}</p>}
      <CardForm config={cardFormConfig()} action={pay} fields={{ id }} cents={order.totalCents} email={user.email}
        label={`Pay ${money(order.totalCents, { cents: true })}`} />
    </div>
  );
}
