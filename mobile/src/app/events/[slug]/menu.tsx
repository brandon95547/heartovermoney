import { useLocalSearchParams } from "expo-router";
import { Food } from "~/features/events/food";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <Food slug={slug} />;
}
