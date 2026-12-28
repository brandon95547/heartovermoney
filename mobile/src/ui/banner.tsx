// A picture with words on it, over a shade that keeps them readable: a city, the current drop.
import { StyleSheet, View } from "react-native";
import { radius } from "~/theme";
import { Picture } from "~/ui/picture";
import { Go } from "~/ui/press";

export function Banner({ src, to, label, width, ratio, shade = 0.6, children }: {
  src: string; to?: string; label: string; width: number; ratio: number; shade?: number; children: React.ReactNode;
}) {
  const inside = (
    <>
      <Picture src={src} alt="" width={width} ratio={ratio} />
      <View style={[StyleSheet.absoluteFill, { experimental_backgroundImage: `linear-gradient(to top, rgba(0,0,0,${shade}), rgba(0,0,0,0))` }]} />
      <View style={styles.words}>{children}</View>
    </>
  );
  return to ? <Go to={to} label={label} style={[styles.box, { width }]}>{inside}</Go> : <View style={{ width }}>{inside}</View>;
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.md, overflow: "hidden" },
  words: { position: "absolute", left: 16, right: 16, bottom: 12 },
});
