// The Connections Messenger: the conversations, and who else is coming, for the next event.
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { eventDate } from "@/lib/format";
import { useUser } from "~/lib/me";
import { signInFor } from "~/lib/navigate";
import { askForNotifications } from "~/lib/notifications";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Empty, Initial } from "~/ui/bits";
import { Loaded, Page } from "~/ui/page";
import { Button, Go, Row, Tap, TextLink } from "~/ui/press";
import { H, T } from "~/ui/text";
import { Bubble, Chain } from "~/features/chat/icons";
import { ConversationRow } from "~/features/chat/row";

type Open = Extract<ScreenData<"chat">, { state: "open" }>;

export function Inbox() {
  const screen = useScreen("chat", {}, { every: 10 });
  const isOpen = screen.data?.state === "open";
  useEffect(() => { if (isOpen) void askForNotifications(); }, [isOpen]);
  if (screen.error?.status === 401) return <Redirect href={signInFor("/chat") as "/signin"} />;
  if (screen.data?.state === "register") return <Redirect href={"/events?for=chat" as "/events"} />;
  return (
    <Page title="Messages" screen={screen} padded={false}>
      <Loaded screen={screen} waiting={<View />}>
        {(data) => (data.state === "open" ? <Messenger data={data} refresh={screen.refresh} /> : (
          <View style={{ padding: 20, gap: 16 }}>
            <Empty>The Messenger opens for each event once registration does. The next city and date are on their way.</Empty>
            <Button look="outline" to="/">See the collections</Button>
          </View>
        ))}
      </Loaded>
    </Page>
  );
}

const TABS = [["messages", "Messages"], ["connections", "Connections"]] as const;

function Messenger({ data, refresh }: { data: Open; refresh: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("messages");
  const user = useUser();
  const unread = data.conversations.reduce((n, c) => n + c.unread, 0);
  const now = new Date();
  return (
    <>
      <View style={styles.top}>
        <Row style={{ gap: 16 }}>
          <View>
            <Initial name={user?.displayName ?? ""} size={48} />
            {unread > 0 && <View style={styles.badge}><T size={13} weight="bold" tone="paper" accessibilityLabel={`${unread} unread`}>{unread > 99 ? "99+" : String(unread)}</T></View>}
          </View>
          <View style={{ flex: 1 }}>
            <T size={18} numberOfLines={1}>{user?.displayName}</T>
            {user?.tagline ? <T tone="muted" numberOfLines={1}>{user.tagline}</T> : <TextLink to="/settings" tone="muted">Add a line about you</TextLink>}
          </View>
        </Row>
        <View style={styles.welcome}><T weight="semibold" tone="paper" center>Welcome to the Connections Messenger!</T></View>
      </View>
      <View style={styles.strip} accessibilityRole="tablist">
        {TABS.map(([id, label]) => (
          <Tap key={id} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: tab === id }} onPress={() => setTab(id)} style={[styles.tab, tab === id && { backgroundColor: color.paper }]}>
            {id === "messages" ? <Bubble /> : <Chain />}
          </Tap>
        ))}
      </View>
      <Row style={styles.caption}>
        <H size={11} weight="bold" caps>{tab === "messages" ? "Messages" : "Connections"}</H>
        {tab === "messages" && <Countdown until={data.closesAt} onEnd={refresh} />}
      </Row>
      {tab === "messages" ? data.conversations.length
        ? data.conversations.map((c) => <ConversationRow key={c.username} conversation={c} now={now} />)
        : <View style={styles.empty}><Empty>No messages yet. Tap the chain link to see who else is coming, and say hello.</Empty></View>
        : <Guests data={data} />}
    </>
  );
}

function Guests({ data: { event, guests } }: { data: Open }) {
  return (
    <>
      <T size={12} tone="muted" style={{ paddingHorizontal: 16, paddingBottom: 8 }}>Registered for {event.title} · {eventDate(event.startsAt)}</T>
      {guests.length ? guests.map((g) => (
        <Go key={g.username} to={`/chat/${g.username}`} style={styles.guest}>
          <Row style={{ gap: 12 }}>
            <Initial name={g.displayName} size={48} tint={color.mist} tone="ink" />
            <View style={{ flex: 1 }}>
              <T size={17} numberOfLines={1}>{g.displayName}</T>
              <T tone="muted" numberOfLines={1}>{g.tagline || `@${g.username}`}</T>
            </View>
            {g.state === "connected" && <View accessible accessibilityLabel="Connected"><Chain width={28} /></View>}
          </Row>
        </Go>
      )) : <View style={styles.empty}><Empty>No other guests have registered yet.</Empty></View>}
    </>
  );
}

// How long the conversations stay before they are deleted: hours, minutes and seconds.
function Countdown({ until, onEnd }: { until: Date; onEnd: () => void }) {
  const end = until.getTime();
  const [left, setLeft] = useState(() => Math.max(0, end - Date.now()));
  useEffect(() => {
    const tick = setInterval(() => {
      const next = Math.max(0, end - Date.now());
      setLeft(next);
      if (!next) { clearInterval(tick); onEnd(); }
    }, 1000);
    return () => clearInterval(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the clock only follows the time it ends
  }, [end]);
  const s = Math.floor(left / 1000), two = (n: number) => String(n).padStart(2, "0");
  return (
    <T size={11} tone="alert" caps={0.05} style={{ marginLeft: "auto" }}>
      Time left before delete <T size={11} weight="bold" tone="alert" style={{ fontVariant: ["tabular-nums"] }}>{Math.floor(s / 3600)}:{two(Math.floor(s / 60) % 60)}:{two(s % 60)}</T>
    </T>
  );
}

const styles = StyleSheet.create({
  top: { padding: 16, paddingTop: 20, gap: 16 },
  badge: { position: "absolute", left: -10, top: -8, minWidth: 24, height: 24, paddingHorizontal: 4, borderRadius: 12, backgroundColor: color.muted, alignItems: "center", justifyContent: "center" },
  welcome: { backgroundColor: color.alert, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: 16 },
  strip: { flexDirection: "row", backgroundColor: color.fog, paddingHorizontal: 16 },
  tab: { width: 80, height: 56, alignItems: "center", justifyContent: "center" },
  caption: { paddingHorizontal: 16, paddingVertical: 12, gap: 8, flexWrap: "wrap" },
  empty: { padding: 16 },
  guest: { paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderColor: color.line },
});
