// A film: its picture, which starts it, what it is about, and the city it belongs to.
import { StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { filmSoonLabel, showsFilmDate } from "@/lib/format";
import { go } from "~/lib/navigate";
import { sharePage } from "~/lib/share";
import { useScreen } from "~/lib/use-screen";
import { color, size } from "~/theme";
import { Clock, Play, Share } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { Picture, useColumn } from "~/ui/picture";
import { Button, IconButton, Row, Tap } from "~/ui/press";
import { H, T } from "~/ui/text";
import { FilmKind } from "~/features/stories/films";

const date = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

export function Film({ slug }: { slug: string }) {
  const screen = useScreen("film", { slug });
  const film = screen.data;
  return (
    <Page title="" back="/films" screen={screen} padded={false}
      right={film && <IconButton label="Share" onPress={() => void sharePage(`/films/${film.slug}`, film.title)}><Share size={22} color={color.ink} strokeWidth={1.5} /></IconButton>}>
      <Loaded screen={screen}>{(f) => f && <Story film={f} />}</Loaded>
    </Page>
  );
}

function Story({ film: f }: { film: NonNullable<ScreenData<"film">> }) {
  const { width } = useColumn();
  const facts = [showsFilmDate(f) && date(f.publishedAt), f.minutes && `${f.minutes} min`].filter(Boolean).join(" · ");
  return (
    <>
      <View>
        <Picture src={f.poster} alt="" width={width} ratio={16 / 9} />
        {f.videoUrl ? (
          <Tap accessibilityLabel={`Watch ${f.title}`} onPress={() => go(f.videoUrl!)} style={styles.over}>
            <View style={styles.play}><Play size={36} color={color.paper} fill={color.paper} /></View>
          </Tap>
        ) : <View style={[styles.over, { backgroundColor: "rgba(0,0,0,0.3)" }]}><T weight="bold" tone="paper" caps>{filmSoonLabel(f.publishedAt)}</T></View>}
      </View>
      <View style={{ padding: size.gutter, gap: 16 }}>
        <FilmKind kind={f.kind} size={12} />
        <H size={24} weight="bold" leading={1.2}>{f.title}</H>
        {!!facts && (
          <Row style={{ gap: 6 }}>
            <Clock size={16} color={color.muted} />
            <T tone="muted">{facts}</T>
          </Row>
        )}
        <T weight="bold" leading={1.6}>{f.summary}</T>
        {!!f.body && <T leading={1.6}>{f.body}</T>}
        {!!f.citySlug && <Button look="outline" to={`/cities/${f.citySlug}`}>{`See the ${f.cityName} collection`}</Button>}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  over: { position: "absolute", left: 0, right: 0, top: 0, bottom: 0, alignItems: "center", justifyContent: "center" },
  play: { width: 80, height: 80, borderRadius: 40, borderWidth: 4, borderColor: color.paper, alignItems: "center", justifyContent: "center", paddingLeft: 6, backgroundColor: "rgba(0,0,0,0.3)" },
});
