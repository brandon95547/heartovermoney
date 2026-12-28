import { useLocalSearchParams } from "expo-router";
import { EventOverview } from "~/features/events/overview";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <EventOverview slug={slug} />;
}
