// What an order's buyer is told about getting it, in one line.
type Order = { kind: string; fulfillment: string | null; fulfilledAt: Date | null; shipAddress: string | null; trackingNumber: string | null };

export function whereOrderIs(o: Order): string {
  if (o.fulfillment === "ship") {
    return `${o.fulfilledAt ? "Shipped" : "Shipping"} to: ${o.shipAddress}${o.trackingNumber ? ` · Tracking ${o.trackingNumber}` : ""}`;
  }
  if (o.fulfilledAt) return "Handed over. Thank you.";
  if (o.kind === "food") return "Pick up from each vendor.";
  if (o.kind === "membership") return "Your monthly membership. It renews until you cancel.";
  return o.kind === "ticket" ? "Show your name at the door." : "Claim it at the door of the event.";
}
