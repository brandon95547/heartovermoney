// A partner's giveaway (the link on the cards a partner hands out, e.g. Super Taco's 200): the
// first people to claim get a free VIP early entry. Once they're gone, the page says how many
// were given away and offers the tickets, whose price goes up the longer people wait.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ClaimGiveaway } from "@/components/ticket-forms";
import { TicketOffer } from "@/components/ticket-offer";
import { PageHeader, Skeleton } from "@/components/ui";
import { getUser } from "@/lib/dal";
import { eventDate, money } from "@/lib/format";
import { getGiveaway, getTicket } from "@/lib/queries";
import { itemShare } from "@/lib/share";

export async function generateMetadata({ params }: PageProps<"/giveaways/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: "Giveaway", openGraph: await itemShare("giveaways", slug, "Giveaway") };
}

export default function GiveawayPage(props: PageProps<"/giveaways/[slug]">) {
  return (
    <main>
      <PageHeader title="Giveaway" />
      <Suspense fallback={<Skeleton className="m-5 h-96" />}><Giveaway params={props.params} /></Suspense>
    </main>
  );
}

async function Giveaway({ params }: { params: PageProps<"/giveaways/[slug]">["params"] }) {
  const { slug } = await params;
  const g = await getGiveaway(slug);
  if (!g) notFound();
  const user = await getUser();
  if (user && await getTicket(g.eventId, user.id)) redirect(`/events/${g.eventSlug}/tickets`);
  const left = Math.max(0, g.cap - g.claimed);
  const offer = <TicketOffer slug={g.eventSlug} steps={g.ticketSteps} startsAt={g.startsAt} vipEntryCents={g.vipEntryCents} />;
  return (
    <div className="space-y-5 p-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-vip">From {g.partner}</p>
        <h2 className="text-2xl font-bold leading-tight">{left ? "Your free VIP early entry" : "The giveaway is over"}</h2>
        <p className="mt-1 text-sm text-muted">{g.eventTitle} · {g.cityName} · {eventDate(g.startsAt)}</p>
      </div>
      {left ? (
        <>
          <p className="text-sm">Thanks for stopping by {g.partner}. Claim your free VIP early entry ({money(g.vipEntryCents)} value) to {g.eventTitle}: {left} of {g.cap} left.</p>
          <ClaimGiveaway slug={slug}>
            <p className="rounded-md bg-fog p-3 text-sm">The last one was just claimed. Tickets are still on sale below.</p>
            {offer}
          </ClaimGiveaway>
          {!user && <p className="text-center text-xs text-muted">You&apos;ll sign in or make an account first.</p>}
        </>
      ) : (
        <>
          <p className="text-sm">All {g.cap} free VIP entries from {g.partner} have been claimed. Your ticket is still waiting, but the price goes up the longer you wait.</p>
          {offer}
        </>
      )}
    </div>
  );
}
