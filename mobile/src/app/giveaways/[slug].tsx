import { useLocalSearchParams } from "expo-router";
import { Giveaway } from "~/features/events/giveaway";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <Giveaway slug={slug} />;
}
