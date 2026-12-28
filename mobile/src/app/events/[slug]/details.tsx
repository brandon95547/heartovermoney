import { useLocalSearchParams } from "expo-router";
import { EventDetails } from "~/features/events/details";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <EventDetails slug={slug} />;
}
