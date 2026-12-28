import { useLocalSearchParams } from "expo-router";
import { Artist } from "~/features/shop/artist";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <Artist slug={slug} />;
}
