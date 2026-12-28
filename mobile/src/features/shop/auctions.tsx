// Every auction lot, by where it stands: live, VIP early Buy Now, preview and closed. The list
// updates itself, and marks the live lots someone leads or has been outbid on.
import { StyleSheet, View } from "react-native";
import { bidStanding, lotPhase, lotPrice, PHASE_LABEL, refreshSeconds, type LotPhase } from "@/lib/auctions";
import { dayAndTime, money, timeLeft } from "@/lib/format";
import type { ScreenData } from "@/lib/app-api/screens";
import { useUser } from "~/lib/me";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Divider, Empty } from "~/ui/bits";
import { Loaded, Page } from "~/ui/page";
import { Picture } from "~/ui/picture";
import { Go, TextLink } from "~/ui/press";
import { SectionLabel, T } from "~/ui/text";

const ORDER: LotPhase[] = ["live", "early", "preview", "closed"];
type Lot = ScreenData<"auctions">[number];

export function Auctions() {
  const screen = useScreen("auctions", {}, { every: (lots) => refreshSeconds(lots.map((l) => lotPhase(l, new Date()))) });
  const isVip = !!useUser()?.isVip;
  return (
    <Page title="Auctions" back="/" screen={screen} style={{ gap: 32 }}>
      <Loaded screen={screen}>
        {(lots) => {
          if (!lots.length) return <Empty>No auction lots yet. They are announced before each event.</Empty>;
          const now = new Date();
          return (
            <>
              <T tone="muted">
                VIP members can take a lot early with Buy Now before the event. At the live auction anyone signed in can bid, except on art, which is for VIP members.
                {!isVip && <> <TextLink to="/membership?next=/auctions">Become a VIP</TextLink></>}
              </T>
              {ORDER.map((phase) => ({ phase, lots: lots.filter((l) => lotPhase(l, now) === phase) })).filter((g) => g.lots.length).map((g) => (
                <View key={g.phase}>
                  <SectionLabel>{PHASE_LABEL[g.phase]}</SectionLabel>
                  {g.lots.map((l, i) => <View key={l.id}>{i > 0 && <Divider />}<LotRow l={l} phase={g.phase} now={now} /></View>)}
                </View>
              ))}
            </>
          );
        }}
      </Loaded>
    </Page>
  );
}

function LotRow({ l, phase, now }: { l: Lot; phase: LotPhase; now: Date }) {
  const price = lotPrice(l, phase);
  const when = phase === "live" ? `${timeLeft(l.auctionEndsAt, now)} left`
    : phase === "closed" ? (l.status === "sold" ? "Sold" : "Closed")
    : `Bidding opens ${dayAndTime(l.auctionStartsAt, now)}`;
  const standing = phase === "live" ? bidStanding(l.myTopCents ?? undefined, l.topBidCents) : null;
  return (
    <Go to={`/auctions/${l.id}`} style={styles.row}>
      <View style={styles.thumb}><Picture src={l.images[0]} alt="" width={80} /></View>
      <View style={{ flex: 1 }}>
        <T weight="semibold" numberOfLines={1}>{l.title}</T>
        <T size={12} tone="muted" numberOfLines={1}>{l.maker} · {l.eventTitle}, {l.cityName}</T>
        <T style={{ marginTop: 4 }}><T size={12} tone="muted">{price.label}</T> <T weight="semibold">{money(price.cents)}</T></T>
        <View style={styles.tags}>
          <T size={11} weight={phase === "live" ? "semibold" : "regular"} tone={phase === "live" ? "alert" : "muted"}>{when}</T>
          <Tag tint={color.fog}>{l.isArt ? "Art · VIP" : "Open to all"}</Tag>
          {standing === "outbid" && <Tag tint={color.alertTint} tone="alert">Outbid</Tag>}
          {standing === "leading" && <Tag tint={color.goTint} tone="go">Highest bidder</Tag>}
        </View>
      </View>
    </Go>
  );
}

const Tag = ({ tint, tone = "ink", children }: { tint: string; tone?: "ink" | "alert" | "go"; children: string }) => (
  <View style={{ borderRadius: 4, paddingHorizontal: 6, backgroundColor: tint }}><T size={11} weight="semibold" tone={tone}>{children}</T></View>
);

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 16, paddingVertical: 16 },
  thumb: { width: 80, height: 80, borderRadius: radius.sm, overflow: "hidden" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
});
