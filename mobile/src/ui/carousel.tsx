import { ScrollView } from "react-native";
import { size } from "~/theme";

const GAP = 16;

// A row of cards that scrolls sideways to the edges of the page.
export function Carousel({ children, card = 160 }: { children: React.ReactNode; card?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={card + GAP} decelerationRate="fast"
      style={{ marginHorizontal: -size.gutter }} contentContainerStyle={{ gap: GAP, paddingHorizontal: size.gutter, paddingBottom: 8 }}>
      {children}
    </ScrollView>
  );
}
