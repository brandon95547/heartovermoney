// After registering: the card, what the Joker meant, and the code for the door.
import { StyleSheet, View } from "react-native";
import { eventDate } from "@/lib/format";
import { VIP_FROM } from "@/lib/membership";
import type { ActionResult } from "@/lib/app-api/actions";
import { useUser } from "~/lib/me";
import { color, radius } from "~/theme";
import { Code, Qr } from "~/ui/code";
import { Button, TextLink } from "~/ui/press";
import { H, T } from "~/ui/text";

type Done = NonNullable<NonNullable<ActionResult<"registerForEvent">>["done"]>;

export function Registered({ type, jokerChoice, ship, slug, code, qr, event }: Done & {
  event: { title: string; cityName: string; cityState: string; startsAt: Date };
}) {
  const isVip = !!useUser()?.isVip;
  return (
    <View style={styles.done}>
      <H size={24} weight="bold" tone="paper" center>You&apos;re registered.</H>
      <T tone="paper" center>{event.title} · {event.cityName}, {event.cityState} · {eventDate(event.startsAt)}</T>
      <T size={16} tone="paper" center>{ship ? `We'll mail your ${type.name} card.` : `Your ${type.name} card is waiting for you at the door.`}</T>
      {jokerChoice === "kept" && <T size={16} weight="semibold" tone="paper" center>You kept the Joker. That means VIP access at the event.</T>}
      {jokerChoice === "gift_card" && <T size={16} weight="semibold" tone="paper" center>Your $20 gift card is ready to spend at the event.</T>}
      {!ship && (
        <View style={styles.pass}>
          <Qr svg={qr} label={`Check-in code ${code}`} />
          <Code>{code}</Code>
          <T size={12} tone="muted" center>Show this at the door. It&apos;s also in My Cards.</T>
        </View>
      )}
      <View style={{ alignSelf: "stretch", gap: 12 }}>
        <Button look="white" to="/chat">Open the Connections Messenger</Button>
        <Button look="light" to={`/events/${slug}`}>See the event</Button>
        <Button look="plain" to="/profile/cards">My cards</Button>
      </View>
      {!isVip && <T size={12} tone="paper" center>Art is for VIP members. <TextLink size={12} tone="paper" to="/membership">Become a VIP</TextLink> from {VIP_FROM} a month.</T>}
    </View>
  );
}

const styles = StyleSheet.create({
  done: { flex: 1, alignItems: "center", justifyContent: "center", gap: 20, paddingHorizontal: 32, paddingVertical: 24 },
  pass: { alignItems: "center", gap: 6, borderRadius: radius.md, backgroundColor: color.paper, padding: 16 },
});
