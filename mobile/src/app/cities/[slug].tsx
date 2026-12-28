import { useLocalSearchParams } from "expo-router";
import { City } from "~/features/shop/cities";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <City slug={slug} />;
}
