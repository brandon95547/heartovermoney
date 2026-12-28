// The door: staff scan a guest's QR (or type its code) to let a ticket holder in, or to hand
// over a collector card. Admins only.
import type { Metadata } from "next";
import { Suspense } from "react";
import { checkInCard, checkInTicket } from "@/app/actions/events";
import { AdminTitle } from "@/components/admin-ui";
import { Empty, Skeleton, buttonClass } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { CardFace } from "@/components/card-face";
import { eventDate } from "@/lib/format";
import { getCheckIn, getTicketCheckIn } from "@/lib/queries";
import { TICKET_LABEL } from "@/lib/tickets";

export const metadata: Metadata = { title: "Check-in" };

export default function CheckInPage(props: PageProps<"/admin/check-in">) {
  return (
    <main className="p-5">
      <AdminTitle title="Door check-in" />
      <Suspense fallback={<Skeleton className="h-64" />}><CheckIn searchParams={props.searchParams} /></Suspense>
    </main>
  );
}

async function CheckIn({ searchParams }: { searchParams: PageProps<"/admin/check-in">["searchParams"] }) {
  const sp = await searchParams;
  const code = typeof sp.code === "string" ? sp.code.slice(0, 40) : "";
  await requireAdmin(`/admin/check-in${code ? `?code=${encodeURIComponent(code)}` : ""}`);
  const ticket = code ? await getTicketCheckIn(code) : null;
  const found = code && !ticket ? await getCheckIn(code) : null;
  return (
    <div className="space-y-6">
      <form action="/admin/check-in" className="flex gap-3">
        <input name="code" defaultValue={code} placeholder="Ticket or card code" aria-label="Ticket or card code" autoCapitalize="characters"
          className="h-12 min-w-0 flex-1 rounded-md bg-fog px-4 font-mono text-base uppercase outline-none focus:ring-2 focus:ring-ink/20" />
        <button className={buttonClass("black")}>Find</button>
      </form>
      {code && !found && !ticket && <Empty>No ticket or registered card has the code {code.toUpperCase()}.</Empty>}
      {ticket && (
        <div className="space-y-4 rounded-md border border-line p-5">
          <div className="text-sm">
            <p className="text-xs font-bold uppercase tracking-widest text-vip">{TICKET_LABEL[ticket.kind]}{ticket.fromGiveaway ? " · giveaway" : ""}</p>
            <p className="text-lg font-bold">{ticket.displayName}</p>
            <p className="text-muted">@{ticket.username}</p>
            <p className="font-mono text-xs">{ticket.code}</p>
          </div>
          <p className="text-sm">{ticket.eventTitle} · {ticket.cityName} · {eventDate(ticket.eventStartsAt)}</p>
          {ticket.kind === "vip_early" && <p className="rounded bg-vip/10 px-3 py-2 text-sm font-semibold text-vip">VIP early entry: in before the doors open</p>}
          {ticket.checkedInAt ? (
            <p className="rounded bg-go/10 px-3 py-2 text-sm font-semibold text-go">Already in, at {ticket.checkedInAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}</p>
          ) : (
            <form action={checkInTicket}>
              <input type="hidden" name="code" value={ticket.code} />
              <button className={buttonClass("black", "w-full")}>Let them in</button>
            </form>
          )}
        </div>
      )}
      {found && (
        <div className="space-y-4 rounded-md border border-line p-5">
          <div className="flex items-center gap-4">
            <span className="w-14 shrink-0"><CardFace type={found.type} /></span>
            <div className="text-sm">
              <p className="text-lg font-bold">{found.displayName}</p>
              <p className="text-muted">@{found.username}</p>
              <p className="font-mono text-xs">{found.code} · {found.type.name}</p>
            </div>
          </div>
          <p className="text-sm">{found.eventTitle} · {found.cityName} · {eventDate(found.eventStartsAt)}</p>
          {found.jokerChoice === "kept" && <p className="rounded bg-vip/10 px-3 py-2 text-sm font-semibold text-vip">Kept the Joker: VIP access tonight</p>}
          {found.jokerChoice === "gift_card" && <p className="rounded bg-fog px-3 py-2 text-sm font-semibold">Give a $20 gift card</p>}
          {found.fulfillment === "ship" ? (
            <p className="rounded bg-fog px-3 py-2 text-sm">This card is being mailed, not collected at the door.</p>
          ) : found.checkedInAt ? (
            <p className="rounded bg-go/10 px-3 py-2 text-sm font-semibold text-go">Handed over at {found.checkedInAt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })}</p>
          ) : (
            <form action={checkInCard}>
              <input type="hidden" name="code" value={found.code} />
              <button className={buttonClass("black", "w-full")}>Hand over the card</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
