// An order's items and its total, as the buyer sees them before and after paying, and as the
// team sees them in the admin panel.
import { money } from "@/lib/format";

type Line = { id: string; label: string; quantity: number; unitPriceCents: number; vendor?: string | null };

export function OrderLines({ items, totalCents }: { items: Line[]; totalCents: number }) {
  return (
    <ul className="divide-y divide-line rounded-md border border-line">
      {items.map((i) => (
        <li key={i.id} className="flex justify-between gap-4 p-4 text-sm">
          <span className="min-w-0 break-words">
            {i.quantity > 1 ? `(${i.quantity}) ` : ""}{i.label}
            {i.vendor && <span className="block text-muted">From {i.vendor}</span>}
          </span>
          <span className="font-semibold">{money(i.unitPriceCents * i.quantity, { cents: true })}</span>
        </li>
      ))}
      <li className="flex justify-between p-4 font-bold"><span>Total</span><span>{money(totalCents, { cents: true })}</span></li>
    </ul>
  );
}
