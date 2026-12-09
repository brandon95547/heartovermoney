// An event's tickets (how many of each, and how many are in) and its partner giveaways: a
// partner hands out cards linking to /giveaways/<slug>, and the first `cap` people to claim get a
// free VIP early entry. Prices are set in the event's details above.
import { saveGiveaway } from "@/app/actions/admin/events";
import { AdminForm } from "@/components/admin-form";
import { Section, TextField } from "@/components/admin-ui";
import { siteUrl } from "@/lib/site";
import { TICKET_LABEL, type TicketKind } from "@/lib/tickets";

type Giveaway = { id: string; slug: string; partner: string; cap: number; claimed: number };

const small = "[&_button]:h-8 [&_button]:px-3 [&_button]:text-xs";

export function Tickets({ eventId, tickets, giveaways }: { eventId: string; tickets: { kind: TicketKind; n: number; inside: number }[]; giveaways: Giveaway[] }) {
  return (
    <Section title="Tickets and giveaways">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {(Object.keys(TICKET_LABEL) as TicketKind[]).map((k) => {
          const row = tickets.find((t) => t.kind === k);
          return (
            <div key={k} className="rounded-md border border-line p-3">
              <dt className="font-bold">{TICKET_LABEL[k]}</dt>
              <dd className="text-xs">{row?.n ?? 0} issued · {row?.inside ?? 0} in</dd>
            </div>
          );
        })}
      </dl>
      <ul className="space-y-3">
        {giveaways.map((g) => (
          <li key={g.id} className="space-y-2 rounded-md border border-line p-4 text-sm">
            <p className="flex flex-wrap justify-between gap-2"><b>{g.partner}</b><span className="text-xs">{g.claimed} of {g.cap} claimed{g.claimed >= g.cap ? " · closed" : ""}</span></p>
            <p className="break-all font-mono text-xs">{siteUrl()}/giveaways/{g.slug}</p>
            <AdminForm action={saveGiveaway} submit="Save" variant="outline" className={`space-y-3 ${small}`}>
              <input type="hidden" name="id" value={g.id} />
              <div className="grid grid-cols-2 gap-3">
                <TextField label="Partner" name="partner" required maxLength={80} defaultValue={g.partner} />
                <TextField label="Free VIP entries" name="cap" type="number" min={1} max={5000} required defaultValue={g.cap} />
              </div>
            </AdminForm>
          </li>
        ))}
      </ul>
      <AdminForm action={saveGiveaway} submit="Add the giveaway" variant="outline">
        <input type="hidden" name="eventId" value={eventId} />
        <div className="grid grid-cols-3 gap-3">
          <TextField label="Partner" name="partner" required maxLength={80} placeholder="Super Taco" />
          <TextField label="Free VIP entries" name="cap" type="number" min={1} max={5000} required defaultValue={200} />
          <TextField label="Address" name="slug" maxLength={60} hint="/giveaways/… — from the partner if empty" />
        </div>
      </AdminForm>
    </Section>
  );
}
