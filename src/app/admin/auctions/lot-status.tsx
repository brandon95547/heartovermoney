// Where a lot stands, for the lot list and the lot's own page. A lot waiting for its listing
// time says so instead of its phase, since nobody can see it on the site yet.
import { Pill } from "@/components/admin-ui";
import { PHASE_LABEL, isHidden, lotPhase } from "@/lib/auctions";
import { dayAndTime, money } from "@/lib/format";

export function LotStatus({ lot, buyer, now = new Date() }: {
  lot: Parameters<typeof lotPhase>[0] & { listedAt: Date | null; soldCents: number | null };
  buyer?: string | null;
  now?: Date;
}) {
  if (lot.status === "sold") return <Pill tone="go">Sold{buyer ? ` to @${buyer}` : ""} for {money(lot.soldCents ?? 0)}</Pill>;
  if (lot.status === "open" && now > lot.auctionEndsAt) return <Pill tone="alert">Ended: close it</Pill>;
  if (lot.status === "open" && lot.listedAt && isHidden(lot, now)) return <Pill>Hidden until {dayAndTime(lot.listedAt, now)}</Pill>;
  const phase = lotPhase(lot, now);
  return <Pill tone={phase === "live" ? "alert" : "neutral"}>{PHASE_LABEL[phase]}</Pill>;
}
