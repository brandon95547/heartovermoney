import { useLocalSearchParams } from "expo-router";
import { Certificate } from "~/features/account/certificate";

export default function Screen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  return <Certificate code={code} />;
}
