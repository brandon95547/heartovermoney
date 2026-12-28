// One conversation in the list. A swipe to the left shows Connect, and swiping past half of it
// connects; the same button is in the conversation's header, for anyone who doesn't swipe.
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import type { ScreenData } from "@/lib/app-api/screens";
import { messageTime } from "@/lib/format";
import { go } from "~/lib/navigate";
import { useDo } from "~/lib/use-action";
import { color } from "~/theme";
import { Initial } from "~/ui/bits";
import { Check, ChevronRight, Plus } from "~/ui/icons";
import { Row, Tap } from "~/ui/press";
import { Notice, T } from "~/ui/text";
import { Chain } from "~/features/chat/icons";

export type Conversation = Extract<ScreenData<"chat">, { state: "open" }>["conversations"][number];

const PANEL = 76;

export function ConversationRow({ conversation: c, now }: { conversation: Conversation; now: Date }) {
  const { act, pending, failure } = useDo("connectWith");
  const still = useReducedMotion();
  const x = useSharedValue(0), from = useSharedValue(0);
  const [open, setOpen] = useState(false);
  // Counts the swipes that connected: each shows its answer a moment, then the row closes.
  const [connects, setConnects] = useState(0);
  const canSwipe = c.canConnect || c.state !== "none";

  const slide = useCallback((shown: boolean) => {
    x.set(withTiming(shown ? -PANEL : 0, { duration: still ? 0 : 180 }));
    setOpen(shown);
  }, [x, still]);
  const connect = async () => {
    if (c.state === "none") await act(c.username);
    setConnects((n) => n + 1);
  };
  useEffect(() => {
    if (!connects) return;
    const closing = setTimeout(() => slide(false), 1500);
    return () => clearTimeout(closing);
  }, [connects, slide]);

  const swiped = (past: boolean) => { slide(past); if (past) void connect(); };
  const swipe = Gesture.Pan().enabled(canSwipe).activeOffsetX([-12, 12]).failOffsetY([-12, 12])
    .onStart(() => { from.set(x.get()); })
    .onUpdate((e) => { x.set(Math.min(0, Math.max(-PANEL, from.get() + e.translationX))); })
    .onEnd(() => { scheduleOnRN(swiped, x.get() < -PANEL / 2); });
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const first = c.displayName.split(" ")[0];

  return (
    <View style={styles.line}>
      {canSwipe && (
        <Tap accessibilityLabel={`Connect with ${first}`} disabled={pending || c.state !== "none"} onPress={() => void connect()} importantForAccessibility={open ? "auto" : "no-hide-descendants"} accessibilityElementsHidden={!open}
          style={[styles.panel, { backgroundColor: c.state === "none" ? color.alert : color.charcoal }]}>
          {c.state === "none" ? <Plus size={36} color={color.paper} strokeWidth={1.5} /> : c.state === "asked"
            ? <><Check size={24} color={color.paper} /><T size={12} tone="paper">Asked</T></>
            : <><Chain width={40} tone="paper" /><T size={12} tone="paper">Connected</T></>}
        </Tap>
      )}
      <GestureDetector gesture={swipe}>
        <Animated.View style={[{ backgroundColor: color.paper }, moved]}>
          <Tap onPress={() => (open ? slide(false) : go(`/chat/${c.username}`))} accessibilityLabel={`${c.displayName}${c.unread ? `, ${c.unread} unread` : ""}. ${c.fromMe ? "You: " : ""}${c.body}`}>
            <Row style={styles.row}>
              <Initial name={c.displayName} size={44} tint={color.mist} tone="ink" />
              <View style={{ flex: 1 }}>
                <Row style={{ gap: 8 }}>
                  <T size={17} weight={c.unread ? "semibold" : "regular"} numberOfLines={1} style={{ flexShrink: 1 }}>{c.displayName}</T>
                  {c.state === "connected" && <Chain width={24} tone="muted" />}
                  <Row style={styles.when}>
                    <T tone="muted">{messageTime(c.createdAt, now)}</T>
                    <ChevronRight size={16} color={color.line} strokeWidth={2} />
                  </Row>
                </Row>
                <T size={15} tone={c.unread ? "ink" : "muted"} numberOfLines={2} leading={1.35}>{c.fromMe ? "You: " : ""}{c.body}</T>
              </View>
            </Row>
          </Tap>
        </Animated.View>
      </GestureDetector>
      <Notice>{failure}</Notice>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderBottomWidth: 1, borderColor: color.line, overflow: "hidden" },
  panel: { position: "absolute", right: 0, top: 0, bottom: 0, width: PANEL, alignItems: "center", justifyContent: "center", gap: 2 },
  row: { gap: 12, paddingHorizontal: 16, paddingVertical: 12, alignItems: "flex-start" },
  when: { marginLeft: "auto", gap: 4 },
});
