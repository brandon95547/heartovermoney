import { Text, type TextProps, type TextStyle } from "react-native";
import { color, font, type Color, type Weight } from "~/theme";

type Props = TextProps & {
  size?: number; weight?: Weight; tone?: Color; center?: boolean;
  // Capitals, spaced out: how much, as a share of the size (the design uses 0.12 to 0.2).
  caps?: boolean | number;
  // Line height as a share of the size.
  leading?: number;
  style?: TextStyle | (TextStyle | false | null | undefined)[];
};

// All of the app's words. They grow with the phone's text size, up to where the layouts hold.
export function T({ size = 14, weight = "regular", tone = "ink", center, caps, leading = 1.45, style, ...rest }: Props) {
  const spacing = caps === true ? 0.14 : caps || 0;
  return (
    <Text maxFontSizeMultiplier={1.5} {...rest}
      style={[
        { fontFamily: font[weight], fontSize: size, lineHeight: size * leading, color: color[tone] },
        center && { textAlign: "center" },
        caps ? { textTransform: "uppercase", letterSpacing: size * spacing } : null,
        style,
      ]} />
  );
}

export const H = (props: Props) => <T accessibilityRole="header" {...props} />;

export const SectionLabel = (props: Props) => <H size={11} weight="bold" tone="charcoal" caps {...props} />;

// A form's error, or what it says when it went well.
export function Notice({ children, good = false }: { children?: string | null; good?: boolean }) {
  if (!children) return null;
  return <T accessibilityLiveRegion="polite" accessibilityRole={good ? "text" : "alert"} tone={good ? "go" : "alert"}>{children}</T>;
}
