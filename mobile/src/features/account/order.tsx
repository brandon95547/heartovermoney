// An order: what was bought, how it reaches its buyer, and the certificates that came with it.
import { Linking, StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { money } from "@/lib/format";
import { whereOrderIs } from "@/lib/orders-text";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Check } from "~/ui/icons";
import { Loaded } from "~/ui/page";
import { Button, Go, Row, TextLink } from "~/ui/press";
import { Code } from "~/ui/code";
import { H, SectionLabel, T } from "~/ui/text";
import { MemberPage } from "~/features/account/member";

type Data = ScreenData<"order">;

export function Order({ id }: { id: string }) {
  // Read again while its payment is still being confirmed.
  const screen = useScreen("order", { id }, { every: (o) => (o?.order.status === "pending" ? 5 : null) });
  return (
    <MemberPage title="Order" back="/profile" screen={screen} style={{ gap: 24 }}>
      <Loaded screen={screen}>{(data) => (data.order.status === "pending" ? <Unpaid id={id} /> : <Paid data={data} />)}</Loaded>
    </MemberPage>
  );
}

function Unpaid({ id }: { id: string }) {
  return (
    <View style={{ gap: 16 }}>
      <H size={20} weight="bold">This order isn't paid yet</H>
      <T tone="muted">Once the payment is in, this page shows your order by itself.</T>
      <Button look="black" to={`/orders/${id}/pay`}>Pay now</Button>
      <TextLink to="/profile">All your orders</TextLink>
    </View>
  );
}

function onward(kind: string, eventSlug: string | null | undefined): [string, string] {
  if (kind === "art") return ["Open your Vault", "/vault"];
  if (kind === "membership") return ["Your membership", "/membership"];
  return eventSlug ? ["Back to the event", `/events/${eventSlug}`] : ["Your orders", "/profile"];
}

function Paid({ data: { order, items, editions, eventSlug } }: { data: Data }) {
  const [label, to] = onward(order.kind, eventSlug);
  return (
    <>
      <View style={{ alignItems: "center", gap: 12 }}>
        <View style={styles.done}><Check size={24} color={color.paper} strokeWidth={2.5} /></View>
        <H size={20} weight="bold">Thank you</H>
      </View>
      <View style={styles.lines}>
        {items.map((i, n) => (
          <Row key={n} style={styles.line}>
            <View style={{ flex: 1 }}>
              <T>{i.quantity > 1 ? `(${i.quantity}) ` : ""}{i.label}</T>
              {!!i.vendor && <T size={12} tone="muted">From {i.vendor}</T>}
            </View>
            <T>{money(i.unitPriceCents * i.quantity, { cents: true })}</T>
          </Row>
        ))}
        <Row style={styles.line}><T weight="bold" style={{ flex: 1 }}>Total</T><T weight="bold">{money(order.totalCents, { cents: true })}</T></Row>
      </View>
      {!!order.cardLabel && (
        <T size={12} tone="muted">Paid with {order.cardLabel}{!!order.receiptUrl && <> · <T size={12} weight="semibold" accessibilityRole="link" onPress={() => void Linking.openURL(order.receiptUrl!)} style={{ textDecorationLine: "underline" }}>Receipt</T></>}</T>
      )}
      {order.status === "refunded"
        ? <View style={[styles.note, { backgroundColor: color.alertTint }]}><T tone="alert" weight="semibold">This order was refunded.</T></View>
        : <T>{whereOrderIs(order)}</T>}
      {editions.length > 0 && (
        <View style={{ gap: 12 }}>
          <SectionLabel>Your certificates of authenticity</SectionLabel>
          {editions.map((e) => (
            <Go key={e.code} to={`/certificates/${encodeURIComponent(e.code)}`} style={styles.note}>
              <T weight="semibold">{e.title} · No. {e.number} of {e.size}</T>
              <Code size={11}>{e.code}</Code>
            </Go>
          ))}
        </View>
      )}
      <Button look="outline" to={to}>{label}</Button>
      <Row style={{ justifyContent: "center", gap: 24 }}>
        <TextLink to="/profile">All your orders</TextLink>
        <TextLink to="/">Continue shopping</TextLink>
      </Row>
    </>
  );
}

const styles = StyleSheet.create({
  done: { width: 48, height: 48, borderRadius: 24, backgroundColor: color.go, alignItems: "center", justifyContent: "center" },
  lines: { borderTopWidth: 1, borderColor: color.line },
  line: { gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: color.line },
  note: { backgroundColor: color.fog, borderRadius: radius.md, padding: 16, gap: 2 },
});
