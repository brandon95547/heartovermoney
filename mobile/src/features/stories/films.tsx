// Films: music videos, city films and stories, all or one kind at a time.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { filmKindLabel, filmSoonLabel } from "@/lib/format";
import { useScreen } from "~/lib/use-screen";
import { color, radius, size } from "~/theme";
import { Empty, Pills } from "~/ui/bits";
import { Play } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { Picture, useColumn } from "~/ui/picture";
import { Go, Row } from "~/ui/press";
import { H, T } from "~/ui/text";

const KINDS = [["", "All"], ["music_video", "Music videos"], ["city_film", "City films"], ["mission_story", "Mission stories"], ["behind_the_scenes", "Behind the scenes"]] as const;

export function Films() {
  const [kind, setKind] = useState<(typeof KINDS)[number][0]>("");
  const screen = useScreen("films", kind ? { kind } : {});
  return (
    <Page title="Films" back="/" screen={screen} style={{ gap: 24 }}>
      <Pills label="Kind of film" options={KINDS} value={kind} onChange={setKind} />
      <Loaded screen={screen}>
        {(films) => (films.length ? films.map((f) => <FilmCard key={f.slug} film={f} />) : <Empty>No films of this kind yet.</Empty>)}
      </Loaded>
    </Page>
  );
}

function FilmCard({ film: f }: { film: ScreenData<"films">[number] }) {
  const { width } = useColumn();
  return (
    <Go to={`/films/${f.slug}`} style={{ gap: 8 }}>
      <View>
        <Picture src={f.poster} alt="" width={width - 2 * size.gutter} ratio={16 / 9} style={{ borderRadius: radius.md }} />
        <Row style={styles.length}>
          {!!f.videoUrl && <Play size={12} color={color.paper} fill={color.paper} />}
          <T size={12} tone="paper">{!f.videoUrl ? filmSoonLabel(f.publishedAt) : f.minutes ? `${f.minutes} min` : "Watch"}</T>
        </Row>
      </View>
      <FilmKind kind={f.kind} size={10} />
      <H size={18} weight="semibold">{f.title}</H>
      <T tone="muted">{f.summary}</T>
    </Go>
  );
}

export const FilmKind = ({ kind, size: s }: { kind: string; size: number }) => (
  <View style={styles.kind}><T size={s} weight="semibold" tone="vip" caps={0.05}>{filmKindLabel[kind]}</T></View>
);

const styles = StyleSheet.create({
  length: { position: "absolute", left: 8, bottom: 8, gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: "rgba(0,0,0,0.7)" },
  kind: { alignSelf: "flex-start", borderWidth: 1, borderColor: color.vip, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
});
