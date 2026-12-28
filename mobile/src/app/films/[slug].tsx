import { useLocalSearchParams } from "expo-router";
import { Film } from "~/features/stories/film";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <Film slug={slug} />;
}
