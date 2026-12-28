import { useLocalSearchParams } from "expo-router";
import { Membership } from "~/features/membership/membership";

export default function Screen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  return <Membership next={next} />;
}
