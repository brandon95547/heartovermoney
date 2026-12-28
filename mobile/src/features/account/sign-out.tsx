// Signing out: this phone's notifications are ended first, so the next person who uses it
// doesn't get this one's messages.
import { useState } from "react";
import { View } from "react-native";
import { goToTab } from "~/lib/navigate";
import { forgetPhone } from "~/lib/notifications";
import { useDo } from "~/lib/use-action";
import { Button } from "~/ui/press";
import { Notice } from "~/ui/text";

export function SignOut() {
  const [failed, setFailed] = useState<string>();
  const { act, pending, failure } = useDo("signOut", { onDone: () => { goToTab("/"); return false; } });
  const signOut = async () => {
    setFailed(undefined);
    try {
      await forgetPhone();
    } catch (e) {
      console.warn("This phone's notifications couldn't be ended:", e);
      return setFailed("You're still signed in: we couldn't reach the website. Please try again.");
    }
    await act();
  };
  return (
    <View style={{ gap: 8 }}>
      <Button look="outline" disabled={pending} onPress={() => void signOut()}>Sign out</Button>
      <Notice>{failed ?? failure}</Notice>
    </View>
  );
}
