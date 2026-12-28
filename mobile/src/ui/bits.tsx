// The website's small shared pieces (src/components/ui.tsx), in the app's own code.
import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { color, radius, type Color } from "~/theme";
import { Tap } from "~/ui/press";
import { T } from "~/ui/text";

export function Empty({ children }: { children: React.ReactNode }) {
  return <View style={styles.empty}><T tone="muted" center>{children}</T></View>;
}

// The COST bar: a dark label block, the share reached so far, and a dashed mark at the goal.
export function ProgressBar({ label, percent, tone = "ink", goalAt = 70 }: { label: string; percent: number; tone?: "ink" | "go" | "vip"; goalAt?: number }) {
  const p = Math.max(0, Math.min(100, percent));
  const fill = { ink: "rgba(59,55,66,0.8)", go: color.go, vip: color.vip }[tone];
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(p) }} style={styles.track}>
      <View style={[StyleSheet.absoluteFill, { right: undefined, width: `${p}%`, backgroundColor: fill }]} />
      <View style={styles.block}><T size={11} weight="semibold" tone="paper" caps={0.025}>{label}</T></View>
      <View style={[styles.goal, { left: `${goalAt}%` }]}><View style={styles.dashes} /></View>
    </View>
  );
}

export function Chip({ children, tone = "ink", tint, style }: { children: React.ReactNode; tone?: Color; tint: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.chip, { backgroundColor: tint }, style]}><T size={10} weight="bold" tone={tone}>{children}</T></View>;
}

// The pills that choose one of a few (a kind of film, pickup or shipping).
export function Pills<V extends string>({ options, value, onChange, label }: { options: readonly (readonly [V, string])[]; value: V; onChange: (v: V) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.pills}>
      {options.map(([v, name]) => {
        const on = v === value;
        return (
          <Tap key={v} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => onChange(v)} hitSlop={4} style={[styles.pill, on && styles.pillOn]}>
            <T size={12} weight="semibold" tone={on ? "paper" : "ink"}>{name}</T>
          </Tap>
        );
      })}
    </View>
  );
}

export function Initial({ name, size = 48, tint = color.ink, tone = "paper" }: { name: string; size?: number; tint?: string; tone?: Color }) {
  return (
    <View accessible={false} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: tint, alignItems: "center", justifyContent: "center" }}>
      <T size={size * 0.38} weight="bold" tone={tone}>{name[0]}</T>
    </View>
  );
}

export function Skeleton({ height = 160, style }: { height?: number; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => { if (!still) o.value = withRepeat(withTiming(0.5, { duration: 900 }), -1, true); }, [o, still]);
  const pulse = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ height, borderRadius: radius.lg, backgroundColor: color.mist }, pulse, style]} />;
}

export const Spinner = ({ tone = "ink" }: { tone?: Color }) => <ActivityIndicator color={color[tone]} />;

export const Divider = ({ style }: { style?: StyleProp<ViewStyle> }) => <View style={[{ height: StyleSheet.hairlineWidth * 2, backgroundColor: color.line }, style]} />;

const styles = StyleSheet.create({
  empty: { borderWidth: 1, borderStyle: "dashed", borderColor: color.line, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 32 },
  track: { height: 32, borderRadius: radius.md, backgroundColor: color.mist, overflow: "hidden" },
  block: { position: "absolute", left: 0, top: 0, bottom: 0, justifyContent: "center", backgroundColor: color.charcoal, paddingHorizontal: 12 },
  goal: { position: "absolute", top: -4, bottom: -4, width: 1, overflow: "hidden" },
  // iOS draws dashes only on a border that goes all the way round, so one side of a box shows.
  dashes: { position: "absolute", left: 0, top: -2, bottom: -2, width: 12, borderWidth: 1, borderStyle: "dashed", borderColor: color.ink },
  chip: { alignSelf: "flex-start", borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { minHeight: 36, justifyContent: "center", borderRadius: radius.pill, borderWidth: 1, borderColor: color.line, paddingHorizontal: 14 },
  pillOn: { backgroundColor: color.ink, borderColor: color.ink },
});
