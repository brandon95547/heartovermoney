// The two tickets on sale for an event: general admission at today's price (and when it goes
// up), and VIP early entry. Shown on the event's Tickets page and on a giveaway that has closed.
import { BuyTicket } from "@/components/ticket-forms";
import type { TicketStep } from "@/db/schema";
import { dayAndTime, money } from "@/lib/format";
import { ticketPrice } from "@/lib/tickets";

export function TicketOffer({ slug, steps, startsAt, vipEntryCents }: { slug: string; steps: TicketStep[]; startsAt: Date; vipEntryCents: number }) {
  const price = ticketPrice(steps, startsAt);
  return (
    <div className="space-y-4">
      {price && (
        <div className="space-y-3 rounded-md border border-line p-4">
          <p className="flex items-baseline justify-between"><span className="font-bold">General admission</span><span className="text-lg font-bold">{money(price.cents)}</span></p>
          {price.rise
            ? <p className="text-sm text-muted">Goes up to {money(price.rise.cents)} {dayAndTime(price.rise.at)}. The sooner you buy, the less you pay.</p>
            : <p className="text-sm text-muted">The last price before the event.</p>}
          <BuyTicket slug={slug} kind="general" label={`Buy a ticket · ${money(price.cents)}`} />
        </div>
      )}
      <div className="space-y-3 rounded-md border border-vip/40 bg-vip/5 p-4">
        <p className="flex items-baseline justify-between"><span className="font-bold">VIP early entry</span><span className="text-lg font-bold">{money(vipEntryCents)}</span></p>
        <p className="text-sm text-muted">Get in before the doors open.</p>
        <BuyTicket slug={slug} kind="vip_early" label={`Get in early · ${money(vipEntryCents)}`} variant="outline" />
      </div>
      <p className="text-center text-xs text-muted">Test mode: no card is charged.</p>
    </div>
  );
}
