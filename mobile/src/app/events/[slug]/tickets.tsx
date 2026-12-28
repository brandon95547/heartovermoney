import { useLocalSearchParams } from "expo-router";
import { Tickets } from "~/features/events/tickets";

export default function Screen() {
  const { slug, won } = useLocalSearchParams<{ slug: string; won?: string }>();
  return <Tickets slug={slug} won={!!won} />;
}
