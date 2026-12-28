// An event's tickets: the guest's own ticket with its door QR, or the tickets on sale.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageHeader, Skeleton } from "@/components/ui";
import { TicketOffer } from "@/components/ticket-offer";
import { TicketPass } from "@/components/ticket-pass";
import { getUser } from "@/lib/dal";
import { checkInQr } from "@/lib/check-in";
import { eventDate } from "@/lib/format";
import { getEvent, getTicket } from "@/lib/queries";

export const metadata: Metadata = { title: "Tickets" };

export default function TicketsPage(props: PageProps<"/events/[slug]/tickets">) {
  return (
    <main>
      <Suspense fallback={<><PageHeader title="Tickets" /><Skeleton className="m-5 h-96" /></>}>
        <Tickets params={props.params} searchParams={props.searchParams} />
      </Suspense>
    </main>
  );
}

async function Tickets({ params, searchParams }: { params: PageProps<"/events/[slug]/tickets">["params"]; searchParams: PageProps<"/events/[slug]/tickets">["searchParams"] }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const found = await getEvent(slug);
  if (!found) notFound();
  const { event, cityName } = found;
  const user = await getUser();
  const ticket = user ? await getTicket(event.id, user.id) : null;
  return (
    <>
      <PageHeader title="Tickets" back={`/events/${slug}`} />
      <div className="space-y-5 p-5">
        <div>
          <h2 className="text-xl font-bold">{event.title} · {cityName}</h2>
          <p className="text-sm text-muted">{eventDate(event.startsAt)} · {event.venue}</p>
        </div>
        {ticket ? (
          <>
            {sp.won && <p role="status" className="rounded-md bg-go/10 p-3 text-sm text-go">It&apos;s yours: a free VIP early entry. See you at the door.</p>}
            <TicketPass ticket={ticket} qr={ticket.checkedInAt ? null : await checkInQr(ticket.code, 132)} />
            <p className="text-xs text-muted">It&apos;s also in My cards, under your profile.</p>
          </>
        ) : <TicketOffer slug={slug} steps={event.ticketSteps} startsAt={event.startsAt} vipEntryCents={event.vipEntryCents} />}
      </div>
    </>
  );
}
