// Monthly membership (business plan: "Initial Revenue Strategy", "Collector Club"). Any tier,
// from $10 a month, makes you a VIP, who can buy art and bid on it. The 700 Club is $77 a month,
// with 700 seats; Mission Sponsor, the Super Optimistic tier, has 100 of them.
// Test mode: choosing a tier records it without charging.
import type { Metadata } from "next";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { cancelTier, chooseTier } from "@/app/actions/account";
import { PageHeader, SectionLabel, Skeleton, buttonClass } from "@/components/ui";
import { getUser } from "@/lib/dal";
import { money } from "@/lib/format";
import { CLUB_SEATS, TIERS } from "@/lib/membership";
import { safeNext } from "@/lib/next-path";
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
          <p className="mt-4 text-xs text-muted">Super Optimistic VIP: a Mission Sponsor, one of 100.</p>
        </section>
      </div>
    </main>
  );
}

async function Tiers({ searchParams }: { searchParams: PageProps<"/membership">["searchParams"] }) {
  const [user, taken, sponsors, sp] = await Promise.all([getUser(), clubSeatsTaken(), tierSeatsTaken("mission_sponsor"), searchParams]);
  const seatsLeft = Math.max(0, CLUB_SEATS - taken);
  const next = typeof sp.next === "string" ? safeNext(sp.next, "") : "";
  return (
    <div className="space-y-3">
      {sp.full && <p role="alert" className="rounded-md bg-[#fdecea] p-3 text-sm">{sp.full === "mission_sponsor" ? "All 100 Mission Sponsor seats are taken." : `All ${CLUB_SEATS} seats in the 700 Club are taken.`}</p>}
      {next && !user?.isVip && <p className="rounded-md bg-vip/10 p-3 text-sm text-vip">Choose a membership and you&apos;ll go straight back to finish your purchase.</p>}
      {TIERS.map((t) => {
        const current = user?.membershipTier === t.id;
        return (
          <form key={t.id} action={chooseTier}
            className={`flex items-center justify-between rounded-md border p-4 ${t.club ? "border-ink" : "border-line"} ${current ? "bg-ink text-white" : ""}`}>
            <input type="hidden" name="tier" value={t.id} />
            {next && <input type="hidden" name="next" value={next} />}
            <div>
              <p className="font-bold">{t.name}</p>
              <p className="text-sm">{money(t.cents, { cents: true })} / month{t.club && t.id !== "seven_hundred_club" ? " · 700 Club" : ""}{t.seats ? " · Super Optimistic VIP" : ""}</p>
              {t.seats && <p className="text-xs opacity-80">{Math.max(0, t.seats - sponsors)} of {t.seats} seats left</p>}
              {t.id === "seven_hundred_club" && <p className="text-xs opacity-80">or $924 a year · {seatsLeft} of {CLUB_SEATS} seats left</p>}
            </div>
            {current ? <span className="text-xs font-bold uppercase">Your tier</span>
              : <button className={buttonClass(t.club ? "black" : "outline", "h-10 px-4 text-xs")}>{user ? "Choose" : "Sign in"}</button>}
          </form>
        );
      })}
      {user?.membershipTier && <form action={cancelTier}><button className="w-full py-2 text-xs text-muted underline">Cancel membership</button></form>}
      <p className="text-center text-xs text-muted">Test mode: no card is charged.</p>
    </div>
  );
}
