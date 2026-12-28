// Monthly membership tiers, from the business plan ("Initial Revenue Strategy"), as Jesse set
// them on 2026-11-24: any membership makes someone a VIP, from $10 a month, and a VIP can bid on
// art. The 700 Club is $77 a month ($924 a year) with 700 seats; the tier above it includes it.
// Super Optimistic VIP has 100 of the 700 seats. Its id is its old name, kept for stored data.
export const TIERS = [
  { id: "supporter", name: "Supporter", cents: 1000, club: false, seats: null },
  { id: "mission_partner", name: "Mission Partner", cents: 5000, club: false, seats: null },
  { id: "seven_hundred_club", name: "700 Club", cents: 7700, club: true, seats: null },
  { id: "mission_sponsor", name: "Super Optimistic VIP", cents: 10000, club: true, seats: 100 },
] as const;

export type TierId = (typeof TIERS)[number]["id"];

export const CLUB_SEATS = 700;

// The least a membership costs, for "Become a VIP from $10 a month".
export const VIP_FROM = `$${TIERS[0].cents / 100}`;

export const CLUB_TIER_IDS: TierId[] = TIERS.filter((t) => t.club).map((t) => t.id);

export const tierById = (id: string | null | undefined) => TIERS.find((t) => t.id === id) ?? null;

// A VIP is any member, or an account the team made VIP (or an admin).
export const isVipMember = (role: string, tier: string | null) => role === "vip" || role === "admin" || !!tier;

// Art is for VIPs: fine art, and every auction lot. Merch and shoes are open to everyone.
export const FINE_ART_KINDS: readonly string[] = ["print", "founders_art"];
export const needsVip = (kind: string) => FINE_ART_KINDS.includes(kind);

export const isSuperOptimistic = (tier: string | null) => tier === "mission_sponsor";

// Why someone who isn't a VIP can't buy a piece yet, if they can't. Art is VIP-only; anything not
// yet released is too, until its release (VIPs' early access). Anyone can still add it to the
// cart: the note says a membership is needed at checkout.
export function vipNote(a: { kind: string; releasesAt: Date | null }, isVip: boolean, now = new Date()): string | undefined {
  if (isVip) return undefined;
  if (needsVip(a.kind)) return `Art is for VIP members, from ${VIP_FROM} a month: you'll need a membership at checkout.`;
  return a.releasesAt && a.releasesAt > now ? "Until its release, only VIP members can buy this drop." : undefined;
}

// Whether a cart holds something only a VIP can check out with.
export const cartNeedsVip = (items: { kind: string; releasesAt: Date | null }[], now = new Date()) =>
  items.some((i) => needsVip(i.kind) || (!!i.releasesAt && i.releasesAt > now));
