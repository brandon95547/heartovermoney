import { useLocalSearchParams } from "expo-router";
import { Lot } from "~/features/shop/lot";

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Lot id={id} />;
}
