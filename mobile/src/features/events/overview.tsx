// Event overview, and the Posts section's homepage for the current event: down the left, the
// photos attached to the event, with + on top to post one; beside them the event contract's
// progress, the ticket, the scoreboard and the menu, its story and its documents. Swiping right
// to left opens the scoreboard too.
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { money } from "@/lib/format";
import type { ScreenData } from "@/lib/app-api/screens";
import { MenuButton } from "~/frame/menu";
import { go } from "~/lib/navigate";
import { useUser } from "~/lib/me";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { ProgressBar } from "~/ui/bits";
import { EventHeading } from "~/ui/event-heading";
import { FileText, Plus } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { Picture } from "~/ui/picture";
import { Button, Go, Row } from "~/ui/press";
import { T } from "~/ui/text";

const POSTS = 104;

export function EventOverview({ slug }: { slug: string }) {
  const screen = useScreen("event", { slug }, { every: 15 });
  const toScoreboard = useMemo(() => Gesture.Pan().runOnJS(true).activeOffsetX(-24).failOffsetX(12).failOffsetY([-16, 16])
    .onEnd((e) => { if (e.translationX < -70 && Math.abs(e.translationY) < 50) go(`/events/${slug}/details`); }), [slug]);
  return (
    <GestureDetector gesture={toScoreboard}>
      <View collapsable={false} style={{ flex: 1 }}>
        <Page title="Overview" left={<MenuButton />} screen={screen} style={styles.page}>
          <Loaded screen={screen}>{(data) => <Overview data={data} />}</Loaded>
        </Page>
      </View>
    </GestureDetector>
  );
}

function Overview({ data }: { data: ScreenData<"event"> }) {
  const { event, cityName, photos, fundedPercent, committed, hasMenu, hasTicket, ticketsFromCents } = data;
  const signedIn = !!useUser();
  const here = `/events/${event.slug}`;
  const [now] = useState(Date.now);
  const days = Math.max(0, Math.ceil((event.startsAt.getTime() - now) / 86_400_000));
  return (
    <View style={styles.columns}>
      <View style={styles.posts}>
        {signedIn && <Go to={`${here}/photos/new`} label="Post a photo to this event" style={[styles.tile, styles.add]}><Plus size={32} color={color.ink} strokeWidth={1.5} /></Go>}
        {photos.map((p) => (
          <Go key={p.id} to={`${here}/photos#${p.id}`} label={p.caption || `Photo by @${p.username}`}>
            <Picture src={p.image} alt="" width={POSTS} contentPosition={{ left: "50%", top: "30%" }} style={styles.tile} />
          </Go>
        ))}
        <Go to={`${here}/photos`} style={[styles.tile, { backgroundColor: color.fog }]}><T size={11} weight="semibold" center>All photos</T></Go>
      </View>
      <View style={styles.story}>
        <EventHeading host={event.hostName} city={cityName} title={event.title} startsAt={event.startsAt} />
        <ProgressBar label="Cost" percent={fundedPercent} />
        <Row style={{ gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
          <Fact value={`${fundedPercent}%`} label="funded" />
          <Fact value={committed} label="committed" />
          <Fact value={days} label={days === 1 ? "day to go" : "days to go"} />
        </Row>
        <Button to={`${here}/tickets`} look={hasTicket ? "outline" : "black"} height={44}>
          {hasTicket ? "Your ticket" : `Tickets${ticketsFromCents !== null ? ` from ${money(ticketsFromCents)}` : ""}`}
        </Button>
        <Row style={{ gap: 8, flexWrap: "wrap" }}>
          <Button to={`${here}/details`} look="quiet" height={44} style={styles.more}>Scoreboard</Button>
          {hasMenu && <Button to={`${here}/menu`} look="quiet" height={44} style={styles.more}>Food + drink</Button>}
        </Row>
        <T size={12} leading={1.65}>{event.description}</T>
        {event.documents.length > 0 && (
          <View style={styles.documents}>
            {event.documents.map((d, i) => (
              <Row key={d.name} style={[styles.document, i > 0 && styles.next]}><FileText size={16} color={color.ink} strokeWidth={1.5} /><T size={12} style={{ flex: 1 }}>{d.name}</T></Row>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const Fact = ({ value, label }: { value: string | number; label: string }) =>
  <View accessible style={{ flexGrow: 1 }}><T weight="bold">{value}</T><T size={12} leading={1.3}>{label}</T></View>;

const styles = StyleSheet.create({
  page: { padding: 16 },
  columns: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  posts: { width: POSTS, gap: 8 },
  tile: { width: POSTS, height: POSTS, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  add: { borderWidth: 2, borderStyle: "dashed", borderColor: "rgba(17,17,17,0.4)" },
  story: { flex: 1, gap: 16 },
  more: { flexGrow: 1, paddingHorizontal: 12 },
  documents: { borderRadius: radius.md, backgroundColor: color.fog, overflow: "hidden" },
  document: { gap: 12, padding: 12 },
  next: { borderTopWidth: 1, borderColor: color.paper },
});
