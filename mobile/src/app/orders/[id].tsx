import { useLocalSearchParams } from "expo-router";
import { Order } from "~/features/account/order";

export default function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Order id={id} />;
}
