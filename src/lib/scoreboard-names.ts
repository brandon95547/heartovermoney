// Who a sale on an event's scoreboard is shown as sold to. Hidden from everyone if the buyer
// chose so in Settings; a VIP's name only to other VIPs. The mask is the same width for every
// name, so it gives nothing away.
import { isVipMember } from "@/lib/membership";

export const buyerName = (sale: { buyer: string; buyerRole: string; buyerTier: string | null; buyerShown: boolean }, viewerIsVip: boolean) =>
  sale.buyerShown && (!isVipMember(sale.buyerRole, sale.buyerTier) || viewerIsVip) ? `@${sale.buyer}` : "@########";
