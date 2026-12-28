// Everything that can be tapped: buttons, and links to the app's own screens.
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from "react-native";
import { go } from "~/lib/navigate";
import { T } from "~/ui/text";
import { color, radius, size, type Color } from "~/theme";

type TapProps = Omit<PressableProps, "style" | "children"> & { style?: StyleProp<ViewStyle>; children?: React.ReactNode };

export function Tap({ style, disabled, accessibilityState, ...rest }: TapProps) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled: !!disabled, ...accessibilityState }} {...rest}
      style={({ pressed }) => [style, pressed && { opacity: 0.6 }]} />
  );
}

// A link: `to` is the page's address, the same in the app and on the website.
export function Go({ to, label, onPress, ...rest }: TapProps & { to: string; label?: string }) {
  return <Tap accessibilityRole="link" accessibilityLabel={label} {...rest} onPress={(e) => { onPress?.(e); go(to); }} />;
}

const LOOK = {
  primary: { box: { backgroundColor: color.charcoal }, text: "paper" },
  black: { box: { backgroundColor: color.ink }, text: "paper" },
  outline: { box: { borderWidth: 1, borderColor: color.ink }, text: "ink" },
  quiet: { box: { backgroundColor: color.mist }, text: "charcoal" },
  // On a black screen: outlined, and filled for the one that matters most.
  light: { box: { borderWidth: 1, borderColor: color.paper }, text: "paper" },
  white: { box: { backgroundColor: color.paper }, text: "ink" },
  plain: { box: { minHeight: 44 }, text: "paper" },
} as const satisfies Record<string, { box: ViewStyle; text: Color }>;

export type ButtonProps = {
  children: string; look?: keyof typeof LOOK; onPress?: () => void; to?: string; disabled?: boolean;
  // Capitals, as the account screens and the ticket buttons have them.
  caps?: number; icon?: React.ReactNode; style?: StyleProp<ViewStyle>; height?: number; label?: string;
};

export function Button({ children, look = "primary", onPress, to, disabled, caps, icon, style, height = size.control, label }: ButtonProps) {
  const { box, text } = LOOK[look];
  return (
    <Tap accessibilityRole={to ? "link" : "button"} accessibilityLabel={label} disabled={disabled} onPress={() => (to ? go(to) : onPress?.())}
      style={[styles.button, { minHeight: height }, box, disabled && styles.off, style]}>
      {icon}
      <T weight="bold" tone={disabled ? "muted" : text} caps={caps} center style={styles.shrink}>{children}</T>
    </Tap>
  );
}

export function IconButton({ label, onPress, to, children, style, ...rest }: TapProps & { label: string; to?: string }) {
  return (
    <Tap accessibilityRole={to ? "link" : "button"} accessibilityLabel={label} hitSlop={4} {...rest}
      onPress={(e) => (to ? go(to) : onPress?.(e))} style={[styles.icon, style]}>
      {children}
    </Tap>
  );
}

// An underlined link in a line of small print.
export function TextLink({ to, children, size: s = 14, tone }: { to: string; children: string; size?: number; tone?: Color }) {
  return <T size={s} tone={tone} weight="semibold" accessibilityRole="link" onPress={() => go(to)} style={styles.underline} suppressHighlighting>{children}</T>;
}

export const Row = ({ style, ...rest }: React.ComponentProps<typeof View>) => <View {...rest} style={[styles.row, style]} />;

const styles = StyleSheet.create({
  button: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderRadius: radius.pill, paddingHorizontal: 24, paddingVertical: 8 },
  off: { backgroundColor: color.mist, borderWidth: 0 },
  shrink: { flexShrink: 1 },
  icon: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.pill },
  underline: { textDecorationLine: "underline" },
  row: { flexDirection: "row", alignItems: "center" },
});
