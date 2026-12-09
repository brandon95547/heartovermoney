// Ticket prices. General admission goes up as the event nears: each step's price starts that
// many days before it (90 days out $20, 60 days $30, 30 days $60), and before the first step the
// first price holds. VIP early entry is one price throughout.
import type { TicketStep } from "@/db/schema";

const DAY = 86_400_000;

export const TICKET_LABEL = { general: "General admission", vip_early: "VIP early entry" } as const;
export type TicketKind = keyof typeof TICKET_LABEL;

export function ticketPrice(steps: TicketStep[], startsAt: Date, now: Date = new Date()) {
  const sorted = [...steps].sort((a, b) => b.daysOut - a.daysOut);
  if (!sorted.length) return null;
  const daysLeft = (startsAt.getTime() - now.getTime()) / DAY;
  const current = sorted.filter((st) => st.daysOut >= daysLeft).at(-1) ?? sorted[0];
  const next = sorted.find((st) => st.daysOut < current.daysOut && st.daysOut < daysLeft);
  return {
    cents: current.cents,
    // When it goes up next, and to what.
    rise: next ? { at: new Date(startsAt.getTime() - next.daysOut * DAY), cents: next.cents } : null,
  };
}

// "90 | 20" per line (days before the event | dollars), as the admin panel shows the steps.
export const formatSteps = (steps: TicketStep[]) =>
  [...steps].sort((a, b) => b.daysOut - a.daysOut).map((st) => `${st.daysOut} | ${st.cents / 100}`).join("\n");

export function parseSteps(v: string): TicketStep[] | null {
  const steps = v.split("\n").map((l) => l.trim()).filter(Boolean).map((line) => {
    const [days, dollars] = line.split("|").map((x) => Number(x.trim().replace(/^\$/, "")));
    return { daysOut: days, cents: Math.round(dollars * 100) };
  });
  const valid = steps.every((st) => Number.isInteger(st.daysOut) && st.daysOut >= 0 && st.daysOut <= 365 && Number.isFinite(st.cents) && st.cents >= 0);
  return valid && new Set(steps.map((st) => st.daysOut)).size === steps.length ? steps : null;
}
