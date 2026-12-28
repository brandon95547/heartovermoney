// An Art + Charity auction lot (screen design pages 5, 12, 13). Before the event it is a
// "Buy Now" page, where VIPs can take the early deal; once the live auction opens it is a "Live
// Auction" page, where anyone signed in can bid, except on art, which stays VIP-only. It updates
// itself while open, and tells a bidder whether they lead or have been outbid.
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { Gallery } from "@/components/gallery";
import { LotActions } from "@/components/shop-forms";
import { PageHeader, ProgressBar, Skeleton } from "@/components/ui";
import { PHASE_TITLE, bidStanding, canBidOn, lotPhase, minimumBid, refreshSeconds } from "@/lib/auctions";
import { getUser } from "@/lib/dal";
import { dayAndTime, eventDate, money, timeLeft } from "@/lib/format";
import { withNext } from "@/lib/next-path";
import { getLot, getScoreboard, myTopBids } from "@/lib/queries";
import { db, schema } from "@/db";
import { eq } from "drizzle-orm";
import { VIP_FROM } from "@/lib/membership";

export async function generateMetadata({ params }: PageProps<"/auctions/[id]">): Promise<Metadata> {
  const { id } = await params;
  const found = await getLot(id);
  return found ? { title: `${found.title} auction` } : {};
}

export default function LotPage(props: PageProps<"/auctions/[id]">) {
  return (
    <main>
      <Suspense fallback={<><PageHeader title="Auction" back="/auctions" /><Skeleton className="m-5 h-96" /></>}>
        <Lot params={props.params} />
      </Suspense>
    </main>
  );
}

async function Lot({ params }: { params: PageProps<"/auctions/[id]">["params"] }) {
  const { id } = await params;
  const [lot, user] = await Promise.all([getLot(id), getUser()]);
  if (!lot) notFound();
  const [event] = await db.select().from(schema.events).where(eq(schema.events.id, lot.eventId)).limit(1);
  const score = await getScoreboard(event);
  const myBids = user ? await myTopBids(user.id) : null;

  const now = new Date();
  const phase = lotPhase(lot, now);
  const live = phase === "live";
  const before = phase === "early" || phase === "preview";
  const vip = !!user?.isVip;
  const current = lot.topBidCents ?? lot.startingBidCents;
  const minBid = minimumBid(lot, lot.topBidCents);
  const sold = lot.status === "sold";
  const closed = phase === "closed";
  // What the figure on the right is.
  const price = sold ? { label: "Sold for", cents: lot.soldCents ?? current }
    : closed ? { label: lot.topBidCents ? "Highest Bid" : "Started at", cents: current }
    : { label: lot.topBidCents ? "Current Bid" : "Starting Bid", cents: current };
  const here = `/auctions/${lot.id}`;
  const standing = phase === "live" ? bidStanding(myBids?.get(lot.id), lot.topBidCents) : null;
  // What a visitor who can't act yet needs to do, and where that link goes.
  const note = closed ? null
    : !user ? { text: before ? "Buy Now is an early deal for VIP members." : "Sign in to bid.", link: withNext("/signin", here), label: "Sign in" }
    : phase === "early" && !vip ? { text: "Buy Now before the event is an early deal for VIP members.", link: withNext("/membership", here), label: "Become a VIP" }
    : live && !canBidOn(lot, vip) ? { text: "Bidding on art is for VIP members.", link: withNext("/membership", here), label: "Become a VIP" }
    : before && !lot.isArt ? { text: "Everyone signed in can bid when the live auction opens.", link: null, label: "" }
    : null;

  return (
    <>
      <AutoRefresh seconds={refreshSeconds([phase])} />
      <PageHeader title={PHASE_TITLE[phase]} back="/auctions" />
      <div className="px-5 pt-5">
        <p className="text-xs">Public Event Contract for <span className="underline">@{lot.hostName.replace(/\s+/g, "")}</span> in <span className="underline">{lot.cityName}</span></p>
        <Link href={`/events/${lot.eventSlug}`} className="mt-1 block text-xl font-bold">{lot.eventTitle}</Link>
        <p className="mb-4 text-xs text-muted">{eventDate(lot.eventStartsAt)}</p>
        <ProgressBar label="Cost" percent={score.fundedPercent} />
      </div>
      <div className="mt-4"><Gallery images={lot.images} alt={lot.title} frame="aspect-[4/3]" /></div>
      <div className="space-y-5 px-5 py-5">
        <p className="text-sm font-semibold">{lot.maker} • {lot.title}</p>
        <div className="flex justify-between gap-4">
          <div className="text-xs leading-relaxed">
            <p className="text-base font-semibold">{lot.quantityLabel}</p>
            <p>Condition: <b>New</b></p>
            <p>Retail Value: <b>{money(lot.retailValueCents)}</b></p>
            {lot.buyNowCents && <p className={live || closed ? "text-muted line-through" : ""}>Buy Now Price: <b>{money(lot.buyNowCents)}</b></p>}
            <p className="mt-1 inline-block rounded bg-fog px-2 py-0.5 font-semibold">{lot.isArt ? "Art · VIP members" : "Open to all bidders"}</p>
          </div>
          <div className="text-right text-xs leading-relaxed">
            <p>{price.label}: <span className={`text-xl font-bold ${before ? "text-mist" : ""}`}>{money(price.cents, { cents: true })}</span></p>
            {!closed && <p>
              {live ? "Time left" : "Auction Time"}:{" "}
              <span className={live ? "text-alert" : "text-go"}>
                {live ? timeLeft(lot.auctionEndsAt, now) : timeLeft(lot.auctionStartsAt, now)} | {dayAndTime(live ? lot.auctionEndsAt : lot.auctionStartsAt, now)}
              </span>
            </p>}
            {lot.bidCount > 0 && <p className="text-muted">{lot.bidCount} bid{lot.bidCount === 1 ? "" : "s"}</p>}
          </div>
        </div>
        <p role="status" className="empty:hidden">
          {standing === "outbid" && <span className="block rounded-md bg-[#fdecea] p-3 text-sm font-semibold text-alert">You&apos;ve been outbid. The current bid is {money(current, { cents: true })}.</span>}
          {standing === "leading" && <span className="block rounded-md bg-go/10 p-3 text-sm font-semibold text-go">You&apos;re the highest bidder.</span>}
        </p>
        {closed ? (
          <p className="rounded-full bg-mist py-3 text-center text-sm font-semibold">{sold ? "This lot is sold" : "Bidding has closed"}</p>
        ) : (
          <LotActions lotId={lot.id} minBidDollars={minBid / 100}
            canBuyNow={phase === "early" && vip}
            canBid={live && !!user && canBidOn(lot, vip)}
            buyNowLabel="Buy Now" />
        )}
        {note && (
          <p className="text-xs text-vip">
            {note.text}{note.link && <> <Link href={note.link} className="font-semibold underline">{note.label}</Link>{note.label === "Become a VIP" ? ` from ${VIP_FROM} a month.` : "."}</>}
          </p>
        )}
        <p className="text-sm leading-relaxed"><b>{lot.maker} • {lot.title}</b> {lot.description}</p>
        <div className="space-y-1 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          <p>Located in: {lot.cityName}, {lot.cityState}, United States</p>
          <p>Pickup: the winner claims the lot at the event.</p>
        </div>
      </div>
    </>
  );
}
