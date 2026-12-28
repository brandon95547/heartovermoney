import { useLocalSearchParams } from "expo-router";
import { PhotoWall } from "~/features/events/photo-wall";

export default function Screen() {
  // A link to one photo carries its id after the #.
  const { slug, "#": photo } = useLocalSearchParams<{ slug: string; "#"?: string }>();
  return <PhotoWall slug={slug} at={photo} />;
}
