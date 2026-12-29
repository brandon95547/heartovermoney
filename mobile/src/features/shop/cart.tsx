// The cart, open to everyone: a guest can check out too, except for art and early drops, which
// are for VIP members. Paying happens on the website's own page.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { money } from "@/lib/format";
import { VIP_FROM, cartNeedsVip } from "@/lib/membership";
import type { ScreenData } from "@/lib/app-api/screens";
import { useUser } from "~/lib/me";
import { signInFor } from "~/lib/navigate";
import { useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { radius } from "~/theme";
import { Divider, Empty } from "~/ui/bits";
import { Choice } from "~/ui/choice";
import { Field } from "~/ui/field";
import { Loaded, Page } from "~/ui/page";
import { Picture } from "~/ui/picture";
import { Button, Go, Row, TextLink } from "~/ui/press";
import { Stepper } from "~/ui/stepper";
import { Notice, T } from "~/ui/text";

type Item = ScreenData<"cart">[number];

export function Cart() {
  const screen = useScreen("cart", {});
  return <Page title="Cart" back="/" screen={screen}><Loaded screen={screen}>{(items) => <Contents items={items} />}</Loaded></Page>;
}

function Contents({ items }: { items: Item[] }) {
  const user = useUser();
  if (!items.length) return <View style={{ gap: 16 }}><Empty>Your cart is empty.</Empty><Button to="/">See the collections</Button></View>;
  const total = items.reduce((t, i) => t + i.priceCents * i.quantity, 0);
  return (
    <View style={{ gap: 24 }}>
      <View>{items.map((i, n) => <Line key={i.artworkId} i={i} first={n === 0} />)}</View>
      <View>
        <Divider style={{ marginBottom: 16 }} />
        <Row style={{ justifyContent: "space-between" }}><T size={18} weight="bold">Total</T><T size={18} weight="bold">{money(total, { cents: true })}</T></Row>
      </View>
      {user ? <CheckoutForm key={user.id} total={total} address={user.shipAddress ?? ""} />
        : cartNeedsVip(items) ? (
          <View style={{ gap: 12 }}>
            <T tone="muted" center>Art and early drops are for VIP members. Sign in as a VIP to check out, or become one from {VIP_FROM} a month.</T>
            <Button look="black" to={signInFor("/cart")}>Sign in to check out</Button>
            <T center><TextLink to="/membership?next=/cart">See memberships</TextLink></T>
          </View>
        ) : (
          <View style={{ gap: 16 }}>
            <T center>Have an account? <TextLink to={signInFor("/cart")}>Sign in</TextLink>, or check out as a guest.</T>
            <CheckoutForm total={total} address="" guest />
          </View>
        )}
      <T center><TextLink to="/">Continue shopping</TextLink></T>
    </View>
  );
}

function Line({ i, first }: { i: Item; first: boolean }) {
  const { submit, pending } = useForm("setCartQuantity");
  const set = (quantity: number) => submit({ artworkId: i.artworkId, quantity: String(quantity) });
  return (
    <View>
      {!first && <Divider />}
      <Row style={styles.line}>
        <Go to={`/art/${i.slug}`} label={i.title} style={styles.thumb}><Picture src={i.images[0]} alt="" width={80} /></Go>
        <View style={{ flex: 1 }}>
          <T size={16} weight="semibold" numberOfLines={1}>{i.title}</T>
          <T size={12} tone="muted" numberOfLines={1}>by {i.artistName} · {Math.max(0, i.editionSize - i.sold)} left</T>
          <T weight="semibold" style={{ marginTop: 4 }}>{money(i.priceCents * i.quantity)}</T>
        </View>
        <Stepper name={i.title} value={i.quantity} onChange={set} disabled={pending} />
      </Row>
    </View>
  );
}

function CheckoutForm({ total, address: saved, guest = false }: { total: number; address: string; guest?: boolean }) {
  const { state, pending, failure, submit } = useForm("checkout");
  const [how, setHow] = useState<"pickup" | "ship">("pickup");
  const [address, setAddress] = useState(saved);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  // Where the code was emailed; a guest types it before the order goes on.
  const sentTo = guest ? state?.confirm : undefined;
  const send = (typed: string) => submit({ fulfillment: how, address: how === "ship" ? address : "", ...(guest && { email, sentTo: sentTo ?? "", code: typed }) });
  return (
    <View style={{ gap: 16 }}>
      {guest && <Field above label="Email for your receipt" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} textContentType="emailAddress" autoComplete="email" />}
      <Choice label="How you’ll receive it" options={[["pickup", "Claim at the event"], ["ship", "Ship to me"]]} value={how} onChange={setHow} />
      {how === "ship" && <Field above label="Shipping address" value={address} onChangeText={setAddress} multiline textContentType="fullStreetAddress" autoComplete="street-address" />}
      {sentTo && <Field above label="6-digit code from your email" value={code} onChangeText={setCode} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={7} />}
      {sentTo && <Button look="outline" disabled={pending} onPress={() => { setCode(""); void send(""); }}>Send a new code</Button>}
      <Notice>{failure ?? state?.error}</Notice>
      {state?.ok && !failure && <T size={14} tone="muted">{state.ok}</T>}
      <Button look="black" disabled={pending} onPress={() => send(code)}>
        {pending ? "One moment…" : `${sentTo ? "Confirm and pay" : "Continue to pay"} · ${money(total)}`}
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { gap: 12, paddingVertical: 16 },
  thumb: { width: 80, borderRadius: radius.sm, overflow: "hidden" },
});
