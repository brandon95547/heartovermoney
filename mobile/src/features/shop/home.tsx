// Products home: the current drop, new works, auction lots ending soon, and each city's
// collection. ☰ opens the menu.
import { StyleSheet, View } from "react-native";
import { MenuButton } from "~/frame/menu";
import { useScreen } from "~/lib/use-screen";
import { size } from "~/theme";
import { Banner } from "~/ui/banner";
import { Skeleton } from "~/ui/bits";
import { Carousel } from "~/ui/carousel";
import { Logo } from "~/ui/logo";
import { Loaded, Page } from "~/ui/page";
import { useColumn } from "~/ui/picture";
import { Row, TextLink } from "~/ui/press";
import { H, SectionLabel, T } from "~/ui/text";
import { ArtworkCard, CityTiles, LotCard } from "~/features/shop/cards";

export function Home() {
  const screen = useScreen("home", {});
  const { width } = useColumn();
  const now = new Date();
  return (
    <Page screen={screen} style={{ paddingTop: 0, paddingBottom: 32 }}>
      <Row style={styles.top}>
        <View style={styles.side}><MenuButton /></View>
        <Logo size={66} />
        <View style={styles.side} />
      </Row>
      <Loaded screen={screen} waiting={<Waiting />}>
        {({ drop, followed, works, lots, cities }) => (
          <>
            {drop && (
              <View style={{ marginBottom: 24 }}>
                <Banner src={drop.heroImage} to={`/cities/${drop.slug}`} label={`Current drop: ${drop.headline || drop.name}`} width={width - size.gutter * 2} ratio={16 / 10} shade={0.7}>
                  <T size={11} weight="bold" tone="paper" caps={0.2}>Current drop</T>
                  <T size={24} weight="bold" tone="paper" leading={1.2}>{drop.headline || `The ${drop.name} collection`}</T>
                  {!!drop.text && <T tone="paper">{drop.text}</T>}
                </Banner>
              </View>
            )}
            <View style={{ marginTop: 8 }}>
              <H size={18} style={styles.heading}>{followed ? "New Works by Artists You Follow" : "New Works"}</H>
              <Carousel>{works.map((a) => <ArtworkCard key={a.slug} a={a} />)}</Carousel>
            </View>
            {lots.length > 0 && (
              <View style={styles.section}>
                <Row style={styles.titled}><H size={18} style={{ flex: 1 }}>Auction Lots Ending Soon</H><TextLink to="/auctions" size={12}>See all</TextLink></Row>
                <Carousel>{lots.map((l) => <LotCard key={l.id} l={l} now={now} />)}</Carousel>
              </View>
            )}
            <View style={styles.section}>
              <Row style={styles.titled}><SectionLabel style={{ flex: 1 }}>Collections</SectionLabel><TextLink to="/cities" size={12}>All cities</TextLink></Row>
              <CityTiles cities={cities} ratio={16 / 7} title={18} visited="Collection" />
            </View>
          </>
        )}
      </Loaded>
    </Page>
  );
}

const Waiting = () => (
  <View accessibilityLabel="Loading">
    <H size={18} style={styles.heading}>New Works</H>
    <Row style={{ gap: 16 }}><Skeleton height={208} style={{ width: 160 }} /><Skeleton height={208} style={{ width: 160 }} /></Row>
    <Skeleton height={150} style={{ marginTop: 32 }} />
  </View>
);

const styles = StyleSheet.create({
  top: { justifyContent: "space-between", paddingVertical: 24 },
  side: { width: 44, marginLeft: -2 },
  heading: { marginBottom: 12 },
  section: { marginTop: 32 },
  titled: { marginBottom: 12, gap: 12 },
});
