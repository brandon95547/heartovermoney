// The two tickets on sale for an event: general admission at today's price (and when it goes
// up), and VIP early entry.
import { StyleSheet, View } from "react-native";
import { dayAndTime, money } from "@/lib/format";
import { ticketPrice, type TicketKind } from "@/lib/tickets";
import { useForm } from "~/lib/use-action";
import { color, radius } from "~/theme";
import { Button, Row } from "~/ui/press";
import { Notice, T } from "~/ui/text";

type Offer = { slug: string; steps: Parameters<typeof ticketPrice>[0]; startsAt: Date; vipEntryCents: number };

export function TicketOffer({ slug, steps, startsAt, vipEntryCents }: Offer) {
  const price = ticketPrice(steps, startsAt);
  return (
    <View style={{ gap: 16 }}>
      {price && (
        <Ticket slug={slug} kind="general" name="General admission" cents={price.cents} action="Buy a ticket"
          about={price.rise ? `Goes up to ${money(price.rise.cents)} ${dayAndTime(price.rise.at)}. The sooner you buy, the less you pay.` : "The last price before the event."} />
      )}
      <Ticket slug={slug} kind="vip_early" name="VIP early entry" cents={vipEntryCents} action="Get in early" about="Get in before the doors open." />
    </View>
  );
}

function Ticket({ slug, kind, name, cents, action, about }: { slug: string; kind: TicketKind; name: string; cents: number; action: string; about: string }) {
  const { state, pending, failure, submit } = useForm("buyTicket");
  const vip = kind === "vip_early";
  return (
    <View style={[styles.ticket, vip && styles.vip]}>
      <Row style={{ justifyContent: "space-between" }}><T weight="bold" size={16}>{name}</T><T size={18} weight="bold">{money(cents)}</T></Row>
      <T tone="muted">{about}</T>
      <Button look={vip ? "outline" : "black"} disabled={pending} onPress={() => void submit({ slug, kind })}>{pending ? "One moment…" : `${action} · ${money(cents)}`}</Button>
      <Notice>{failure ?? state?.error}</Notice>
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { gap: 12, borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: 16 },
  vip: { borderColor: "rgba(85,40,224,0.4)", backgroundColor: "rgba(85,40,224,0.05)" },
});
