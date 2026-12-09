// One event: its details, its tickets and giveaways, its food vendors and their menus, and links to its cards, lots and scoreboard.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteEvent } from "@/app/actions/admin/events";
import { AdminForm } from "@/components/admin-form";
import { AdminTitle, Section, adminLink } from "@/components/admin-ui";
import { Skeleton } from "@/components/ui";
import { requireAdmin } from "@/lib/admin";
import { isUuid } from "@/lib/admin-forms";
import { getAdminEvent, listAllCities } from "@/lib/admin-queries";
import { EventForm } from "../event-form";
import { Tickets } from "./tickets";
import { Vendors } from "./vendors";

export const metadata: Metadata = { title: "Event" };

export default function AdminEventPage(props: PageProps<"/admin/events/[id]">) {
  return (
    <main className="p-5">
      <AdminTitle title="Event" back={{ href: "/admin/events", label: "Events" }} />
      <Suspense fallback={<Skeleton className="h-96" />}><Event params={props.params} /></Suspense>
    </main>
  );
}

async function Event({ params }: { params: PageProps<"/admin/events/[id]">["params"] }) {
  const { id } = await params;
  await requireAdmin(`/admin/events/${id}`);
  const found = isUuid(id) ? await getAdminEvent(id) : null;
  if (!found) notFound();
  const { event, menu, vendors, tickets, giveaways } = found;
  return (
    <div className="space-y-10">
      <div className="flex flex-wrap gap-4">
        <Link href={`/events/${event.slug}`} className={adminLink}>View on the site</Link>
        <Link href={`/events/${event.slug}/details`} className={adminLink}>Scoreboard</Link>
        <Link href={`/admin/cards?event=${event.id}`} className={adminLink}>Collector cards</Link>
        <Link href={`/admin/auctions?event=${event.id}`} className={adminLink}>Auction lots</Link>
      </div>
      <EventForm event={event} cities={await listAllCities()} />
      <Tickets eventId={event.id} tickets={tickets} giveaways={giveaways} />
      <Vendors eventId={event.id} vendors={vendors} menu={menu} />
      <Section title="Delete">
        <AdminForm action={deleteEvent} submit="Delete this event" variant="danger" confirmText={`Delete “${event.title}”? This can't be undone.`}>
          <input type="hidden" name="id" value={event.id} />
          <p className="text-sm text-muted">Only an event with no cards, lots, photos or sales can be deleted.</p>
        </AdminForm>
      </Section>
    </div>
  );
}
