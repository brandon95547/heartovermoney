// My cards: the collector cards and tickets this person holds, with the codes to show at the
// door. What was last read is kept on the phone, so they open without signal.
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { eventDate } from "@/lib/format";
import { readKept } from "~/lib/kept";
import { useScreen, type ScreenState } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Chip, Empty } from "~/ui/bits";
import { CardFace } from "~/ui/card-face";
import { Code, Qr } from "~/ui/code";
import { Loaded } from "~/ui/page";
import { Button, Go, Row } from "~/ui/press";
import { T } from "~/ui/text";
import { TicketPass } from "~/ui/ticket-pass";
import { MemberPage } from "~/features/account/member";

type Passes = ScreenData<"passes">;

// The website's answer, or without one what was kept from the last time.
function usePasses(): ScreenState<Passes> {
  const screen = useScreen("passes", {});
  const [kept, setKept] = useState<Passes | null>(null);
  const { data, error } = screen;
  const offline = !data && error?.status === 0;
  useEffect(() => { if (offline) void readKept<Passes>("passes").then(setKept); }, [offline]);
  return offline && kept ? { ...screen, data: kept } : screen;
}

export function MyPasses() {
  const screen = usePasses();
  return (
    <MemberPage title="My cards" back="/profile" screen={screen} style={{ gap: 16 }}>
      <Loaded screen={screen}>
        {({ cards, tickets }) => (
          <>
            {cards.map((c) => <CardPass key={c.code} card={c} />)}
            {tickets.map((t) => <TicketPass key={t.code} ticket={t}><Where event={t} /></TicketPass>)}
            {!cards.length && (
              <>
                <Empty>Collector cards you claim for an event appear here, with the code to show at the door.</Empty>
                <Button look="black" to="/events">Get your card for the next event</Button>
              </>
            )}
          </>
        )}
      </Loaded>
    </MemberPage>
  );
}

function Where({ event: e }: { event: Pick<Passes["cards"][number], "eventSlug" | "eventTitle" | "cityName" | "eventStartsAt" | "venue"> }) {
  return (
    <Go to={`/events/${e.eventSlug}`} style={{ paddingVertical: 4 }}>
      <T weight="semibold" style={{ textDecorationLine: "underline" }}>{e.eventTitle} · {e.cityName}</T>
      <T size={12} tone="muted">{eventDate(e.eventStartsAt)}{e.venue ? ` · ${e.venue}` : ""}</T>
    </Go>
  );
}

const handed = (d: Date) => `Handed over ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" })}`;

function CardPass({ card: c }: { card: Passes["cards"][number] }) {
  return (
    <View style={styles.card}>
      <Row style={{ gap: 16, alignItems: "flex-start" }}>
        <CardFace type={c.type} width={64} />
        <View style={{ flex: 1, gap: 4, alignItems: "flex-start" }}>
          <T weight="bold">{c.type.name}</T>
          <Code size={12}>{c.code}</Code>
          <Where event={c} />
          <Chip tint={color.fog}>{c.checkedInAt ? handed(c.checkedInAt) : c.fulfillment === "ship" ? "Shipping by mail" : "Waiting at the door"}</Chip>
          {c.jokerChoice === "kept" && <T size={12} tone="vip" weight="semibold">Joker kept: VIP access at the event</T>}
          {c.jokerChoice === "gift_card" && <T size={12} weight="semibold">$20 gift card to spend at the event</T>}
          {c.fulfillment === "ship" && !!c.shipAddress && <T size={12} tone="muted">To: {c.shipAddress}</T>}
        </View>
      </Row>
      {c.qr && (
        <Row style={styles.door}>
          <Qr svg={c.qr} label={`Card code ${c.code}`} />
          <T size={12} tone="muted" leading={1.6} style={{ flex: 1 }}>Show this at the door to collect your card. Staff scan it, or read them the code.</T>
        </Row>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: 16 },
  door: { marginTop: 16, paddingTop: 16, gap: 16, borderTopWidth: 1, borderColor: color.line },
});
