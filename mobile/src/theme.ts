import { Platform } from "react-native";

// The website's colors, sizes and type (src/app/globals.css), for the app's own components.
export const color = {
  ink: "#111111",
  paper: "#ffffff",
  charcoal: "#3b3742",
  mist: "#e8eded",
  fog: "#f5f6f6",
  muted: "#6b6870",
  line: "#dedfe1",
  vip: "#5528e0",
  vipTint: "#eeeafc",
  go: "#19722e",
  goTint: "#e8f1ea",
  alert: "#b9271d",
  alertTint: "#fdecea",
  alertOnDark: "#ff8a80",
  scrim: "rgba(0,0,0,0.5)",
  onDark: "rgba(0,0,0,0.4)",
} as const;

export type Color = keyof typeof color;

export const font = {
  regular: "Montserrat_400Regular",
  medium: "Montserrat_500Medium",
  semibold: "Montserrat_600SemiBold",
  bold: "Montserrat_700Bold",
} as const;

export type Weight = keyof typeof font;

// Codes and clocks, whose figures all take the same width.
export const mono = Platform.select({ ios: "Menlo-Bold", default: "monospace" });

export const size = {
  header: 56,
  nav: 64,
  gutter: 20,
  control: 48,
  field: 56,
  // The widest a page gets: a phone's column, and a tablet's from `tablet` up.
  column: 448,
  tablet: 768,
  tabletColumn: 672,
} as const;

export const radius = { sm: 2, md: 6, lg: 8, pill: 999 } as const;
