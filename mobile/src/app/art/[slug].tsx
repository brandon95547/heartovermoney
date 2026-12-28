import { useLocalSearchParams } from "expo-router";
import { Art } from "~/features/shop/art";

export default function Screen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  return <Art slug={slug} />;
}
