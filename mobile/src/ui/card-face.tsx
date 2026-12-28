// A collector card's face: its picture once the design is added, else the stand-in mark (with
// the corner marks on the larger cards of the card process).
import { StyleSheet, View } from "react-native";
import { color, radius } from "~/theme";
import { Picture } from "~/ui/picture";
import { T } from "~/ui/text";

type Face = { name: string; corner: string; face: string; image: string | null };

export function CardFace({ type, width, corners = false, light = false }: { type: Face; width: number; corners?: boolean; light?: boolean }) {
  const tone = light ? "ink" : "paper";
  if (type.image) return <Picture src={type.image} alt="" width={width} ratio={5 / 7} style={{ width, borderRadius: radius.md }} />;
  // The corner marks read down the card's edge, a letter's width in.
  const corner = <T size={9} weight="bold" tone={tone} numberOfLines={1} maxFontSizeMultiplier={1} style={styles.mark}>{type.corner}</T>;
  return (
    <View accessible={false} style={[styles.card, { width, backgroundColor: light ? color.paper : color.ink }]}>
      {corners && <View style={[styles.corner, { top: 8, left: 4 }]}>{corner}</View>}
      <T size={corners ? 36 : 24} tone={tone} maxFontSizeMultiplier={1}>{type.face}</T>
      {corners && <View style={[styles.corner, { bottom: 8, right: 4, transform: [{ rotate: "180deg" }] }]}>{corner}</View>}
    </View>
  );
}

const LONG = 60;
const styles = StyleSheet.create({
  card: { aspectRatio: 5 / 7, borderRadius: radius.md, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  corner: { position: "absolute", width: 14, height: LONG },
  mark: { position: "absolute", width: LONG, height: 14, lineHeight: 14, left: (14 - LONG) / 2, top: (LONG - 14) / 2, transform: [{ rotate: "90deg" }] },
});
