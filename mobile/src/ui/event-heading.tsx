// Whose event it is, where, its name and when: over an event, its scoreboard and its lots.
import type { StyleProp, ViewStyle } from "react-native";
import { View } from "react-native";
import { eventDate } from "@/lib/format";
import { go } from "~/lib/navigate";
import { H, T } from "~/ui/text";

const under = { textDecorationLine: "underline" } as const;

export function EventHeading({ host, city, title, startsAt, to, style }: {
  host: string; city: string; title: string; startsAt: Date; to?: string; style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={style}>
      <T size={12}>Public Event Contract for <T size={12} style={under}>@{host.replace(/\s+/g, "")}</T> in <T size={12} style={under}>{city}</T></T>
      <H size={20} weight="bold" leading={1.3} style={{ marginTop: 4 }} accessibilityRole={to ? "link" : "header"} onPress={to ? () => go(to) : undefined}>{title}</H>
      <T size={12} tone="muted">{eventDate(startsAt)}</T>
    </View>
  );
}
