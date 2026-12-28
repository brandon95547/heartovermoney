// Event details: sponsors and Tonight's Scoreboard: what it cost, what came in, where it goes,
// and every limited-edition sale. The server hides VIPs' names from everyone but other VIPs.
import { ScrollView, StyleSheet, View } from "react-native";
import { money } from "@/lib/format";
import { withNext } from "@/lib/next-path";
import type { ScreenData } from "@/lib/app-api/screens";
import { useUser } from "~/lib/me";
import { useScreen } from "~/lib/use-screen";
import { color, radius, size, type Color } from "~/theme";
import { ProgressBar } from "~/ui/bits";
import { EventHeading } from "~/ui/event-heading";
import { DollarSign, Heart } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { Go, Row, TextLink } from "~/ui/press";
import { SectionLabel, T } from "~/ui/text";

export function EventDetails({ slug }: { slug: string }) {
  const screen = useScreen("scoreboard", { slug }, { every: 15 });
  return (
    <Page title="Details" back={`/events/${slug}`} screen={screen} padded={false} style={{ paddingVertical: 20, gap: 24 }}>
      <Loaded screen={screen}>{(data) => <Scoreboard data={data} />}</Loaded>
    </Page>
  );
}

function Scoreboard({ data: { event, cityName, score, sales } }: { data: ScreenData<"scoreboard"> }) {
  const isVip = !!useUser()?.isVip;
  const came = [["Tickets", score.tickets], ["Food + bev", score.food], ["Product sells", score.products], ["Art sells", score.art]] as const;
  return (
    <>
      <View style={[styles.side, { gap: 16 }]}>
        <EventHeading host={event.hostName} city={cityName} title={event.title} startsAt={event.startsAt} />
        {score.net > 0 ? <Split costShare={(event.costCents / score.revenue) * 100} /> : <ProgressBar label="Cost" percent={score.fundedPercent} />}
      </View>
      {event.sponsors.length > 0 && (
        <View style={styles.band}>
          <SectionLabel style={[styles.side, { marginBottom: 12 }]}>Sponsors</SectionLabel>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.side, { gap: 12 }]}>
            {event.sponsors.map((s) => <View key={s.name} style={styles.sponsor}><T size={12} weight="bold" center>{s.name}</T></View>)}
          </ScrollView>
        </View>
      )}
      <View style={[styles.side, { gap: 8 }]}>
        <SectionLabel style={{ marginBottom: 4 }}>Tonight&apos;s Scoreboard</SectionLabel>
        <Line tint={color.vip} tone="paper" icon={<Heart size={16} color={color.paper} fill={color.paper} />} label={`Goes to @${event.charityName.replace(/\s+/g, "")}`} value={money(score.charity)} />
        <T size={11} tone="muted" style={{ paddingHorizontal: 4 }}>{event.artCharityPercent}% of art sales and {event.auctionCharityPercent}% of auction sales.</T>
        <Line tint={color.ink} tone="paper" icon={<DollarSign size={16} color={color.paper} />} label="Profit for the group" value={money(score.groupProfit)} />
        <Line tint={color.alertTint} label="Total event cost" value={`-${money(score.costCents)}`} />
        <Line tint={color.goTint} label="Total event revenue" value={money(score.revenue)} />
      </View>
      <View style={[styles.side, { gap: 4 }]}>
        <SectionLabel style={{ marginBottom: 4 }}>Total revenue</SectionLabel>
        {came.map(([label, cents]) => <Row key={label} accessible style={styles.apart}><T caps={0.025}>{label}</T><T weight="bold">{money(cents)}</T></Row>)}
      </View>
      <View style={[styles.band, styles.side]}>
        <Row style={{ paddingBottom: 8 }}>
          {(["Sold by", "Sold to", "Price"] as const).map((h, i) => <T key={h} size={10} weight="medium" tone="muted" caps={0} style={[styles.cell, i === 2 && styles.price]}>{h.toUpperCase()}</T>)}
        </Row>
        {sales.map((sale) => {
          const to = sale.artSlug ? `/art/${sale.artSlug}` : sale.lotId ? `/auctions/${sale.lotId}` : null;
          return (
            <Row key={sale.id} style={styles.sale}>
              <View style={styles.cell}>
                <T size={12}>{sale.soldBy}</T>
                {to && <Go to={to} label={sale.label} hitSlop={8}><T size={10} tone="muted" style={{ textDecorationLine: "underline" }}>{sale.label}</T></Go>}
              </View>
              <T size={12} style={styles.cell}>{sale.buyer}</T>
              <T size={12} style={[styles.cell, styles.price]}>{money(sale.cents)}</T>
            </Row>
          );
        })}
        {!sales.length && <T size={12} tone="muted" center style={[styles.sale, { paddingVertical: 16 }]}>No art sold yet tonight.</T>}
        {!isVip && sales.length > 0 && (
          <T size={11} tone="muted" style={{ marginTop: 12 }}>VIP members&apos; names are shown only to other VIPs. <TextLink size={11} to={withNext("/membership", `/events/${event.slug}/details`)}>Become a VIP</TextLink></T>
        )}
      </View>
    </>
  );
}

// Once revenue covers the cost: how it splits between the cost and the profit.
function Split({ costShare }: { costShare: number }) {
  return (
    <Row accessible accessibilityLabel={`Cost ${Math.round(costShare)}% of revenue`} style={styles.split}>
      <View style={[styles.part, { width: `${costShare}%`, backgroundColor: color.charcoal }]}><T size={11} weight="semibold" tone="paper" numberOfLines={1}>COST</T></View>
      <Row style={[styles.part, { flex: 1, gap: 8, backgroundColor: color.ink, justifyContent: "flex-start" }]}><T size={11} weight="semibold" tone="paper">PROFIT</T><Heart size={16} color={color.paper} fill={color.paper} /></Row>
    </Row>
  );
}

function Line({ tint, tone = "ink", icon, label, value }: { tint: string; tone?: Color; icon?: React.ReactNode; label: string; value: string }) {
  return (
    <Row accessible style={[styles.line, { backgroundColor: tint }]}>
      {icon}<T size={12} weight="semibold" tone={tone} caps={0.025} style={{ flex: 1 }}>{label}</T><T size={12} weight="semibold" tone={tone}>{value}</T>
    </Row>
  );
}

const styles = StyleSheet.create({
  side: { paddingHorizontal: size.gutter },
  band: { backgroundColor: color.fog, paddingVertical: 16 },
  sponsor: { width: 112, height: 80, borderRadius: radius.md, backgroundColor: color.paper, padding: 8, alignItems: "center", justifyContent: "center" },
  line: { borderRadius: radius.sm, paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  apart: { justifyContent: "space-between" },
  sale: { borderTopWidth: 1, borderColor: color.line, paddingVertical: 6 },
  cell: { flex: 1 },
  price: { flex: 0.6, textAlign: "right" },
  split: { height: 32, borderRadius: radius.md, overflow: "hidden" },
  part: { height: "100%", paddingHorizontal: 12, justifyContent: "center" },
});
