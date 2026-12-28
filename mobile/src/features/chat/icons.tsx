// The Messenger's own two icons, drawn as on the website.
import Svg, { Path } from "react-native-svg";
import { color, type Color } from "~/theme";

export const Bubble = ({ size = 25, tone = "ink" }: { size?: number; tone?: Color }) => (
  <Svg width={size} height={size} viewBox="11 0 64 64" fill="none" stroke={color[tone]} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
    <Path d="M30.3 55.9A28 28 0 1 0 19.2 45.7C20 52 18.5 57.5 15 61C20 60.5 26 58.5 30.3 55.9Z" />
  </Svg>
);

export const Chain = ({ width = 40, tone = "ink" }: { width?: number; tone?: Color }) => (
  <Svg width={width} height={width / 2} viewBox="4 4 110 56" fill="none" stroke={color[tone]} strokeWidth={6} strokeLinecap="round">
    <Path d="M68.3 36.8V29A19 19 0 0 0 49.3 10H28.3A19 19 0 0 0 9.3 29V34.7A19 19 0 0 0 28.3 53.7H44" />
    <Path d="M75.7 10H88.8A19 19 0 0 1 107.8 29V34.7A19 19 0 0 1 88.8 53.7H70.5A19 19 0 0 1 51.5 34.7V26.8" />
  </Svg>
);
