// What is shown at the door: a QR code, drawn on the server and kept with the screen's data so it
// still shows without a signal, and the code it stands for.
import { View } from "react-native";
import { SvgXml } from "react-native-svg";
import { color, mono, type Color } from "~/theme";
import { T } from "~/ui/text";

export function Qr({ svg, label, size = 132 }: { svg: string; label: string; size?: number }) {
  return <View accessible accessibilityRole="image" accessibilityLabel={label}><SvgXml xml={svg} width={size} height={size} /></View>;
}

export const Code = ({ children, size = 14, tone = "ink" }: { children: string; size?: number; tone?: Color }) =>
  <T size={size} style={{ fontFamily: mono, color: color[tone] }}>{children}</T>;
