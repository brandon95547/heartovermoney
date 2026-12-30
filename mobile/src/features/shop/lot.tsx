// One auction lot: its photos, what it costs now, how long is left, and Buy Now or a bid. While
// it is live the page keeps itself up to date.
import { useState } from "react";
import { StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { bidPrice, bidStanding, canBidOn, lotNote, LATE_BID_NOTE, lotPhase, minimumBid, PHASE_TITLE, refreshSeconds } from "@/lib/auctions";
import { dayAndTime, money, timeLeft } from "@/lib/format";
import { VIP_FROM } from "@/lib/membership";
import { withNext } from "@/lib/next-path";
import type { ScreenData } from "@/lib/app-api/screens";
import { useUser } from "~/lib/me";
import { askForNotifications } from "~/lib/notifications";
import { useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { color, font, radius, size } from "~/theme";
import { Divider, ProgressBar } from "~/ui/bits";
import { Checkbox } from "~/ui/check";
import { EventHeading } from "~/ui/event-heading";
import { Gallery } from "~/ui/gallery";
import { Loaded, Page } from "~/ui/page";
import { useColumn } from "~/ui/picture";
import { Button, Row, TextLink } from "~/ui/press";
import { Notice, T } from "~/ui/text";

type Data = ScreenData<"lot">;

export function Lot({ id }: { id: string }) {
  const screen = useScreen("lot", { id }, { every: ({ lot }) => refreshSeconds([lotPhase(lot, new Date())]) });
  const phase = screen.data && lotPhase(screen.data.lot, new Date());
  const open = screen.data && phase !== "closed" && !screen.data.unpaidOrder;
  return (
    <Page title={phase ? PHASE_TITLE[phase] : "Auction"} back="/auctions" screen={screen} padded={false} foot={open && <Actions data={screen.data!} />}>
      <Loaded screen={screen}>{(data) => <Details data={data} />}</Loaded>
    </Page>
  );
}

function Details({ data: { lot, fundedPercent, myTopCents, myLimitCents, unpaidOrder } }: { data: Data }) {
  const { width } = useColumn();
  const { height } = useWindowDimensions();
  const now = new Date(), phase = lotPhase(lot, now);
  const live = phase === "live", closed = phase === "closed", before = phase === "early" || phase === "preview";
  const price = bidPrice(lot, phase);
  const standing = live ? bidStanding(myTopCents ?? undefined, lot.topBidCents) : null;
  const at = live ? lot.auctionEndsAt : lot.auctionStartsAt;
  return (
    <>
      <View style={styles.top}>
        <EventHeading host={lot.hostName} city={lot.cityName} title={lot.eventTitle} startsAt={lot.eventStartsAt} to={`/events/${lot.eventSlug}`} style={{ marginBottom: 16 }} />
        <ProgressBar label="Cost" percent={fundedPercent} />
      </View>
      <View style={{ marginTop: 16 }}><Gallery images={lot.images} alt={lot.title} height={Math.max(180, Math.min(width * 0.75, height - 440))} /></View>
      <View style={styles.body}>
        <T weight="semibold">{lot.maker} • {lot.title}</T>
        <Row style={{ alignItems: "flex-start", gap: 16 }}>
          <View style={{ flex: 1 }}>
            <T size={16} weight="semibold">{lot.quantityLabel}</T>
            <T size={12} leading={1.6}>Condition: <T size={12} weight="bold">New</T></T>
            <T size={12} leading={1.6}>Retail Value: <T size={12} weight="bold">{money(lot.retailValueCents)}</T></T>
            {!!lot.buyNowCents && <T size={12} leading={1.6} tone={before ? "ink" : "muted"} style={before ? undefined : { textDecorationLine: "line-through" }}>Buy Now Price: <T size={12} weight="bold" tone={before ? "ink" : "muted"}>{money(lot.buyNowCents)}</T></T>}
            <View style={styles.who}><T size={12} weight="semibold">{lot.isArt ? "Art · VIP members" : "Open to all bidders"}</T></View>
          </View>
          <View style={{ maxWidth: "62%", alignItems: "flex-end" }}>
            {/* The label takes the price's line height, or iOS cuts off the price's top. */}
            <T size={20} weight="bold" leading={1.5} tone={before ? "muted" : "ink"} style={{ textAlign: "right" }}><T size={12} leading={2.5}>{price.label}: </T>{money(price.cents, { cents: true })}</T>
            {!closed && <T size={12} leading={1.6} style={{ textAlign: "right" }}>{live ? "Time left" : "Auction Time"}: <T size={12} tone={live ? "alert" : "go"}>{timeLeft(at, now)} | {dayAndTime(at, now)}</T></T>}
            {lot.bidCount > 0 && <T size={12} tone="muted">{lot.bidCount} bid{lot.bidCount === 1 ? "" : "s"}</T>}
            {live && <T size={12} tone="muted" style={{ textAlign: "right" }}>{LATE_BID_NOTE}</T>}
          </View>
        </Row>
        {standing && (
          <View accessibilityLiveRegion="polite" style={[styles.standing, { backgroundColor: standing === "outbid" ? color.alertTint : color.goTint }]}>
            <T weight="semibold" tone={standing === "outbid" ? "alert" : "go"}>{standing === "outbid" ? `You've been outbid. The current bid is ${money(price.cents, { cents: true })}.` : `You're the highest bidder.${myLimitCents ? ` We'll bid for you up to ${money(myLimitCents)}.` : ""}`}</T>
          </View>
        )}
        {unpaidOrder ? (
          <View style={{ gap: 8 }}><T weight="semibold" center>You won this lot.</T><Button to={`/orders/${unpaidOrder}/pay`}>Pay for it</Button></View>
        ) : closed && (
          <View style={styles.closed}><T weight="semibold" center>{lot.status === "sold" ? "This lot is sold" : "Bidding has closed"}</T></View>
        )}
        <T leading={1.6}><T weight="bold">{lot.maker} • {lot.title}</T> {lot.description}</T>
        <Divider />
        <View style={{ gap: 4 }}>
          <T size={12} tone="muted">Located in: {lot.cityName}, {lot.cityState}, United States</T>
          <T size={12} tone="muted">Pickup: the winner claims the lot at the event.</T>
        </View>
      </View>
    </>
  );
}

// Buy Now and Place bid, in view the whole time.
function Actions({ data: { lot } }: { data: Data }) {
  const user = useUser();
  const vip = !!user?.isVip, phase = lotPhase(lot, new Date());
  const least = minimumBid(lot, lot.topBidCents) / 100;
  const canBid = phase === "live" && !!user && canBidOn(lot, vip);
  const buy = useForm("buyNow");
  const bid = useForm("placeBid", { onDone: ({ result }) => { if (!result?.error) { setTyped(""); void askForNotifications(); } } });
  const [bidding, setBidding] = useState(false);
  const [typed, setTyped] = useState("");
  const [auto, setAuto] = useState(false);
  // Someone else's higher bid moves the least up under the person's fingers.
  const amount = Number(typed) >= least ? typed : String(least);
  const note = lotNote(lot, phase, user);
  return (
    <View style={styles.actions}>
      <Row style={{ gap: 12 }}>
        <Button disabled={!(phase === "early" && vip) || buy.pending} onPress={() => buy.submit({ lotId: lot.id })} style={{ flex: 1 }}>{buy.pending ? "One moment…" : "Buy Now"}</Button>
        <Button disabled={!canBid} onPress={() => setBidding((b) => !b)} style={{ flex: 1 }}>Place bid</Button>
      </Row>
      <Notice>{buy.failure ?? buy.state?.error}</Notice>
      {bidding && canBid && (
        <Row style={{ gap: 12 }}>
          <Row style={styles.amount}>
            <T size={16} weight="semibold">$</T>
            <TextInput accessibilityLabel={auto ? "Your highest bid in dollars" : "Your bid in dollars"} keyboardType="number-pad" value={typed} placeholder={String(least)} placeholderTextColor={color.muted} onChangeText={(v) => setTyped(v.replace(/\D/g, ""))}
              maxLength={7} maxFontSizeMultiplier={1.5} style={styles.input} />
          </Row>
          <Button look="black" disabled={bid.pending} onPress={() => bid.submit({ lotId: lot.id, amount, auto: auto ? "on" : "" })}>{bid.pending ? "Bidding…" : `Bid ${auto ? "up to " : ""}$${Number(amount).toLocaleString("en-US")}`}</Button>
        </Row>
      )}
      {bidding && canBid && (
        <>
          <Checkbox label="Make this my highest bid and bid for me" checked={auto} onChange={setAuto} />
          {auto && <T size={12} tone="muted">We bid only as much as it takes to keep you ahead, up to this amount.</T>}
        </>
      )}
      <Notice good={!bid.failure && !bid.state?.error}>{bid.failure ?? bid.state?.error ?? bid.state?.ok}</Notice>
      {note && (
        <T size={12} tone="vip">
          {note.text}{note.to && <> <TextLink size={12} to={withNext(note.to, `/auctions/${lot.id}`)}>{note.to === "/signin" ? "Sign in" : "Become a VIP"}</TextLink>{note.to === "/membership" ? ` from ${VIP_FROM} a month.` : "."}</>}
        </T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: size.gutter, paddingTop: size.gutter },
  body: { padding: size.gutter, gap: 20 },
  who: { alignSelf: "flex-start", marginTop: 4, borderRadius: radius.sm, backgroundColor: color.fog, paddingHorizontal: 8, paddingVertical: 2 },
  standing: { borderRadius: radius.md, padding: 12 },
  closed: { borderRadius: radius.pill, backgroundColor: color.mist, paddingVertical: 12 },
  actions: { paddingHorizontal: size.gutter, paddingVertical: 12, gap: 8, borderTopWidth: 1, borderColor: color.line },
  amount: { flex: 1, height: size.control, borderRadius: radius.pill, backgroundColor: color.fog, paddingHorizontal: 20, gap: 4 },
  input: { flex: 1, height: "100%", fontFamily: font.semibold, fontSize: 16, color: color.ink },
});
