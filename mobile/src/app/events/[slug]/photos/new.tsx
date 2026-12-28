import { useLocalSearchParams } from "expo-router";
import { NewPhoto } from "~/features/events/new-photo";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <NewPhoto slug={slug} />;
}
