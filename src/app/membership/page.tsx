// Monthly membership (business plan: "Initial Revenue Strategy", "Collector Club"). Any tier,
// from $10 a month, makes you a VIP, who can buy art and bid on it. The 700 Club is $77 a month,
// with 700 seats; Super Optimistic VIP has 100 of them.
// Someone paying by card manages it here: another tier, the card, ending it.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { AutoRefresh } from "@/components/auto-refresh";
import { EndMembership, KeepMembership, MoveTier } from "@/components/membership-forms";
import { PageHeader, SectionLabel, Skeleton, buttonClass } from "@/components/ui";
import { getUser } from "@/lib/dal";
import { calendarDay, money } from "@/lib/format";
import { CLUB_SEATS, TIERS, tierById } from "@/lib/membership";
import { safeNext, withNext } from "@/lib/next-path";
import { getMembership, type Membership } from "@/lib/payments/memberships";
import { clubSeatsTaken, tierSeatsTaken } from "@/lib/queries";

export const metadata: Metadata = { title: "Membership" };

export default function MembershipPage(props: PageProps<"/membership">) {
  return (
    <main>
      <PageHeader title="Membership" back="/profile" />
      <div className="space-y-6 p-5">
        <div>
          <h2 className="text-2xl font-bold leading-tight">What will happen if we completely give God one year of our lives?</h2>
          <p className="mt-2 text-sm text-muted">Monthly support sends the mission to the next city. Limited artwork, real testimonies, visible Gospel impact.</p>
          <p className="mt-2 text-sm font-semibold">Any membership makes you a VIP: you can buy art, before and during each event, and get the auctions&apos; early Buy Now deals.</p>
        </div>
        <Suspense fallback={<Skeleton className="h-96" />}><Tiers searchParams={props.searchParams} /></Suspense>
        <section className="rounded-md bg-fog p-5">
          <SectionLabel className="mb-3">Collector Club</SectionLabel>
          <ul className="space-y-2 text-sm">
            {["Early access to every city drop", "Documentary previews and private livestreams", "First access to artist proofs", "Invitations to selected city experiences"].map((b) => (
              <li key={b} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" /> {b}</li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

async function Tiers({ searchParams }: { searchParams: PageProps<"/membership">["searchParams"] }) {
  const [user, taken, sponsors, sp] = await Promise.all([getUser(), clubSeatsTaken(), tierSeatsTaken("mission_sponsor"), searchParams]);
  const membership = user ? await getMembership(user.id) : null;
  const seatsLeft = Math.max(0, CLUB_SEATS - taken);
  const next = safeNext(sp.next, "");
  // Asking Square just now may have confirmed the first payment, after the account was read.
  const tierId = membership && membership.status !== "pending" ? membership.tier : user?.membershipTier;
  const vip = !!user?.isVip || !!tierId;
  const settled = !!membership && membership.status !== "pending";
  return (
    <div className="space-y-3">
      {membership && <Standing membership={membership} />}
      {next && vip && <Link href={next} className={buttonClass("black", "w-full")}>Continue your purchase</Link>}
      {next && !vip && !membership && <p className="rounded-md bg-vip/10 p-3 text-sm text-vip">Choose a membership and you&apos;ll go straight back to finish your purchase.</p>}
      {TIERS.map((t) => {
        const current = tierId === t.id;
        const join = `/membership/join/${t.id}`;
        return (
          <div key={t.id} className={`flex items-center justify-between gap-4 rounded-md border p-4 ${t.club ? "border-ink" : "border-line"} ${current ? "bg-ink text-white" : ""}`}>
            <div>
              <p className="font-bold">{t.name}</p>
              <p className="text-sm">{money(t.cents, { cents: true })} / month{t.club && t.id !== "seven_hundred_club" ? " · 700 Club" : ""}</p>
              {t.seats && <p className="text-xs opacity-80">{Math.max(0, t.seats - sponsors)} of {t.seats} seats left</p>}
              {t.id === "seven_hundred_club" && <p className="text-xs opacity-80">or $924 a year · {seatsLeft} of {CLUB_SEATS} seats left</p>}
            </div>
            {current ? <span className="shrink-0 text-xs font-bold uppercase">Your tier</span>
              : membership?.nextTier === t.id ? <span className="shrink-0 text-xs font-bold uppercase">Next month</span>
              : !membership ? <Link href={next ? withNext(join, next) : join} aria-label={`Choose ${t.name}`} className={buttonClass(t.club ? "black" : "outline", "h-10 shrink-0 px-4 text-xs")}>{user ? "Choose" : "Sign in"}</Link>
              : membership.status === "active" && !membership.endsOn ? <MoveTier tier={t.id} label="Switch" dark={!!t.club}
                  confirmText={`Move to ${t.name} at ${money(t.cents, { cents: true })} a month? It starts with your next payment.`} />
              : null}
          </div>
        );
      })}
      {settled && <Manage membership={membership} />}
      {!membership && tierId && <EndMembership confirmText="End your membership now? It was given to you by the team, so nothing is charged." />}
    </div>
  );
}

// Where a paid membership stands, above the tiers.
function Standing({ membership: m }: { membership: Membership }) {
  const until = m.endsOn ?? m.paidThrough;
  if (m.status === "pending") {
    return (
      <div role="status" className="rounded-md bg-fog p-4 text-sm">
        <AutoRefresh seconds={5} />
        <p className="font-semibold">Your first payment is being confirmed.</p>
        <p className="text-muted">This usually takes a few seconds. The page updates by itself.</p>
      </div>
    );
  }
  if (m.status === "past_due") {
    return (
      <div role="alert" className="space-y-3 rounded-md bg-alert/10 p-4 text-sm text-alert">
        <p><b>Your last payment didn&apos;t go through.</b> Pay it to keep your membership. A new card is used from the next payment on.</p>
        {m.openInvoiceUrl && <a href={m.openInvoiceUrl} className={buttonClass("black", "w-full")}>Pay it now</a>}
      </div>
    );
  }
  return (
    <p role="status" className="rounded-md bg-fog p-4 text-sm">
      {m.endsOn ? <>Your membership ends on <b>{calendarDay(until!)}</b> and won&apos;t be charged again.</>
        : <>Your membership renews by itself{until && <>. It&apos;s paid through <b>{calendarDay(until)}</b></>}.{m.nextTier && <> Then you move to <b>{tierById(m.nextTier)?.name}</b>.</>}</>}
    </p>
  );
}

function Manage({ membership: m }: { membership: Membership }) {
  if (m.endsOn) return <KeepMembership />;
  return (
    <div className="space-y-2 pt-2">
      {m.nextTier && <MoveTier tier={m.tier} label={`Stay on ${tierById(m.tier)?.name}`} dark={false} />}
      <p className="flex items-center justify-between gap-4 text-sm">
        <span>{m.cardLabel ? `Paid with ${m.cardLabel}` : "Your card"}</span>
        <Link href="/membership/card" className="inline-flex min-h-11 items-center font-semibold underline">Change card</Link>
      </p>
      <EndMembership confirmText="Cancel your membership? You stay a member to the end of the month you paid for." />
    </div>
  );
}
