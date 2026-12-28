import { View } from "react-native";
import { size } from "~/theme";
import { useColumn } from "~/ui/picture";

// Equal columns inside the page's padding: `phone` across, or `tablet` from a tablet up. Each
// child is told its width, so a picture asks for the right file.
export function Grid<I>({ items, phone, tablet, gap, id, children }: {
  items: readonly I[]; phone: number; tablet: number; gap: number; id: (item: I) => string; children: (item: I, width: number) => React.ReactNode;
}) {
  const column = useColumn();
  const across = column.tablet ? tablet : phone;
  const width = Math.floor((column.width - size.gutter * 2 - gap * (across - 1)) / across);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
      {items.map((item) => <View key={id(item)} style={{ width }}>{children(item, width)}</View>)}
    </View>
  );
}
