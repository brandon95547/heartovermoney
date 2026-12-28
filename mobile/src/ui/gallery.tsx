// Swipeable photos, as on the art and auction screens, with arrows, dots and "2 of 4".
import { useRef, useState } from "react";
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from "react-native";
import { color, radius } from "~/theme";
import { ChevronLeft, ChevronRight } from "~/ui/icons";
import { Picture, useColumn } from "~/ui/picture";
import { IconButton, Tap } from "~/ui/press";
import { T } from "~/ui/text";

// Past this many photos the dots say nothing the count doesn't.
const MAX_DOTS = 6;

export function Gallery({ images, alt, height }: { images: string[]; alt: string; height: number }) {
  const { width } = useColumn();
  const [index, setIndex] = useState(0);
  const strip = useRef<ScrollViewInstance>(null);
  const many = images.length > 1;
  const show = (i: number) => strip.current?.scrollTo({ x: i * width, animated: true });
  return (
    <View>
      <ScrollView ref={strip} horizontal pagingEnabled scrollEnabled={many} showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
        onScroll={(e) => setIndex(Math.max(0, Math.min(images.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}>
        {images.map((src, i) => (
          <View key={src} style={{ width, height }}>
            <Picture src={src} alt={many ? `${alt}, photo ${i + 1} of ${images.length}` : alt} width={Math.min(width, height)} height={height} contentFit="contain" priority={i === 0 ? "high" : "low"} />
          </View>
        ))}
      </ScrollView>
      {many && (
        <View style={styles.foot} pointerEvents="box-none">
          <View style={styles.pill}>
            <Arrow label="Previous photo" off={index === 0} onPress={() => show(index - 1)}><ChevronLeft size={20} color={color.paper} /></Arrow>
            {images.length <= MAX_DOTS && images.map((src, i) => (
              <Tap key={src} accessibilityLabel={`Photo ${i + 1}`} accessibilityState={{ selected: i === index }} onPress={() => show(i)} hitSlop={{ top: 10, bottom: 10 }} style={styles.dotBox}>
                <View style={[styles.dot, i === index && { backgroundColor: color.paper }]} />
              </Tap>
            ))}
            <T size={12} weight="semibold" tone="paper" style={{ paddingHorizontal: 8, fontVariant: ["tabular-nums"] }}>{index + 1} of {images.length}</T>
            <Arrow label="Next photo" off={index === images.length - 1} onPress={() => show(index + 1)}><ChevronRight size={20} color={color.paper} /></Arrow>
          </View>
        </View>
      )}
    </View>
  );
}

const Arrow = ({ label, off, onPress, children }: { label: string; off: boolean; onPress: () => void; children: React.ReactNode }) => (
  <IconButton label={label} disabled={off} onPress={onPress} style={off && { opacity: 0.4 }}>{children}</IconButton>
);

const styles = StyleSheet.create({
  foot: { position: "absolute", left: 0, right: 0, bottom: 12, alignItems: "center" },
  pill: { flexDirection: "row", alignItems: "center", borderRadius: radius.pill, backgroundColor: "rgba(17,17,17,0.8)" },
  dotBox: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: color.paper },
});
