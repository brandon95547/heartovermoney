import Svg, { Path } from "react-native-svg";
import { MARK } from "@/lib/logo-mark";
import { color } from "~/theme";

export function Logo({ size = 40, reversed = false }: { size?: number; reversed?: boolean }) {
  return (
    <Svg width={(size * 370) / 830} height={size} viewBox="60 55 370 830" accessibilityLabel="Heart Over Money" accessibilityRole="image">
      <Path fill={reversed ? color.paper : color.ink} fillRule="evenodd" d={MARK} />
    </Svg>
  );
}
