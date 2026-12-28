// The website's cards (src/components/cards.tsx): an artwork, an auction lot, a city.
import { StyleSheet, View } from "react-native";
import { lotPhase, lotPrice } from "@/lib/auctions";
import { money, timeLeft } from "@/lib/format";
import { color, radius } from "~/theme";
import { Banner } from "~/ui/banner";
import { Chip } from "~/ui/bits";
import { Grid } from "~/ui/grid";
import { Picture } from "~/ui/picture";
import { Go } from "~/ui/press";
import { T } from "~/ui/text";
import type { ScreenData } from "@/lib/app-api/screens";

type Home = ScreenData<"home">;
type Artwork = Home["works"][number];

const WIDTH = 160;

export function ArtworkCard({ a, width = WIDTH, stock = false }: { a: Artwork; width?: number; stock?: boolean }) {
  const soldOut = a.sold >= a.editionSize;
  return (
    <Go to={`/art/${a.slug}`} label={`${a.title} by ${a.artistName}, ${money(a.priceCents)}${soldOut ? ", sold out" : ""}`} style={{ width }}>
      <View style={styles.picture}>
        <Picture src={a.images[0]} alt="" width={width} />
        {soldOut && <Chip tint={color.ink} tone="paper" style={{ position: "absolute", left: 8, top: 8 }}>SOLD OUT</Chip>}
      </View>
      <T numberOfLines={1} style={{ marginTop: 8 }}>{a.artistName}</T>
      <T size={12} tone="muted" numberOfLines={1}>{a.title}</T>
      <T weight="semibold">{money(a.priceCents)}</T>
      {stock && !soldOut && <T size={11} tone="muted">{a.editionSize - a.sold} of {a.editionSize} left</T>}
    </Go>
  );
}

export const ArtGrid = ({ works }: { works: Artwork[] }) => (
  <Grid items={works} phone={2} tablet={3} gap={16} id={(a) => a.slug}>{(a, width) => <ArtworkCard a={a} width={width} stock />}</Grid>
);

export function LotCard({ l, now }: { l: Home["lots"][number]; now: Date }) {
  const price = lotPrice(l, lotPhase(l, now));
  const left = l.status === "open" ? `${timeLeft(l.auctionEndsAt, now)} left` : "Sold";
  return (
    <Go to={`/auctions/${l.id}`} label={`${l.title} by ${l.maker}, ${price.label} ${money(price.cents)}, ${left}`} style={{ width: WIDTH }}>
      <View style={styles.picture}>
        <Picture src={l.images[0]} alt="" width={WIDTH} />
        <Chip tint="rgba(255,255,255,0.9)" tone="alert" style={{ position: "absolute", left: 8, bottom: 8 }}>{left}</Chip>
      </View>
      <T numberOfLines={1} style={{ marginTop: 8 }}>{l.maker}</T>
      <T size={12} tone="muted" numberOfLines={1}>{l.title}</T>
      <T numberOfLines={1}><T size={12} tone="muted">{price.label}</T> <T weight="semibold">{money(price.cents)}</T></T>
    </Go>
  );
}

export const CityTiles = ({ cities, ratio, title, visited }: { cities: ScreenData<"cities">; ratio: number; title: number; visited: string }) => (
  <Grid items={cities} phone={1} tablet={2} gap={12} id={(c) => c.slug}>
    {(c, width) => {
      const under = c.visitedOn ? visited : "Next city";
      return (
        <Banner src={c.heroImage} to={`/cities/${c.slug}`} label={`${c.name}, ${c.state}. ${under}`} width={width} ratio={ratio}>
          <T size={title} weight="bold" tone="paper">{c.name}, {c.state}</T>
          <T size={12} tone="paper" caps={0.05}>{under}</T>
        </Banner>
      );
    }}
  </Grid>
);

const styles = StyleSheet.create({ picture: { borderRadius: radius.sm, overflow: "hidden" } });
