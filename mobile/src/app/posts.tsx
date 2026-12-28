// The Posts button's address: it leads to the next event, as on the website.
import { Redirect } from "expo-router";
import { useMe } from "~/lib/me";

export default function Screen() {
  const me = useMe();
  return <Redirect href={(me?.postsHome ?? "/events") as "/events"} />;
}
