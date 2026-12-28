// The collections: every city visited and the next one, and each city's own page.
import { StyleSheet, View } from "react-native";
import { useScreen } from "~/lib/use-screen";
import { color, radius, size } from "~/theme";
import { Banner } from "~/ui/banner";
import { Empty } from "~/ui/bits";
import { Music, Play } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { useColumn } from "~/ui/picture";
import { Go, Row } from "~/ui/press";
import { SectionLabel, T } from "~/ui/text";
import { ArtGrid, CityTiles } from "~/features/shop/cards";

export function Cities() {
  const screen = useScreen("cities", {});
  return (
    <Page title="Collections" back="/" screen={screen} style={{ gap: 16 }}>
      <T tone="muted">One city, one mission, one testimony, one limited art collection. Every piece is tied to the city it came from.</T>
      <Loaded screen={screen}>{(cities) => <CityTiles cities={cities} ratio={2} title={20} visited="The collection" />}</Loaded>
    </Page>
  );
}

export function City({ slug }: { slug: string }) {
  const screen = useScreen("city", { slug });
  const { width } = useColumn();
  return (
    <Page title="City" back="/" screen={screen} padded={false}>
      <Loaded screen={screen}>
        {({ city, works, film }) => (
          <>
            <Banner src={city.heroImage} label={city.name} width={width} ratio={16 / 10} shade={0.7}>
              <T size={12} tone="paper" caps={0.2}>{city.visitedOn ? "The collection" : "Next city"}</T>
              <T size={30} weight="bold" tone="paper" leading={1.2} accessibilityRole="header">{city.name}, {city.state}</T>
            </Banner>
            <View style={styles.body}>
              <T size={16} leading={1.6}>{city.story}</T>
              {!!city.songTitle && <Row style={styles.song}><Music size={20} color={color.ink} strokeWidth={1.5} /><T style={{ flex: 1 }}>Song: <T weight="bold">{city.songTitle}</T></T></Row>}
              {film && <Go to={`/films/${film.slug}`} label={`Watch ${film.title}`} style={styles.film}><Play size={20} color={color.ink} strokeWidth={1.5} /><T style={{ flex: 1 }}>Watch <T weight="bold">{film.title}</T></T></Go>}
              <View style={{ gap: 12 }}>
                <SectionLabel>The {city.name} collection</SectionLabel>
                {works.length ? <ArtGrid works={works} /> : <Empty>The {city.name} collection will be revealed after the trip.</Empty>}
              </View>
            </View>
          </>
        )}
      </Loaded>
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { padding: size.gutter, gap: 24 },
  song: { gap: 12, padding: 16, borderRadius: radius.md, backgroundColor: color.fog },
  film: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: radius.md, borderWidth: 1, borderColor: color.line },
});
