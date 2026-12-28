import { useLocalSearchParams } from "expo-router";
import { Conversation } from "~/features/chat/conversation";

export default function Screen() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return <Conversation username={username} />;
}
