// Ending the account for good: says what is erased first, and asks for the word to be typed.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { goToTab } from "~/lib/navigate";
import { scrollToEnd } from "~/lib/scroll";
import { useForm } from "~/lib/use-action";
import { color, radius } from "~/theme";
import { Field } from "~/ui/field";
import { Tap } from "~/ui/press";
import { Notice, T } from "~/ui/text";

export function DeleteAccount() {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  // The website forgets this phone's notifications together with the account.
  const { submit, pending, state, failure } = useForm("deleteMyAccount", { onDone: ({ goto }) => { if (!goto) return; goToTab("/"); return false; } });
  return (
    <View style={{ gap: 12 }}>
      <Tap accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
        <T tone="alert" weight="semibold" style={{ textDecorationLine: "underline" }}>Delete my account</T>
      </Tap>
      {open && (
        <View style={styles.box} onLayout={scrollToEnd}>
          <T>This ends your membership and erases your name, email, address, photos and messages. Tickets, bids and cards for events to come are given up. Records of what you bought stay, without your name. It can't be undone.</T>
          <Field above label="Type DELETE to confirm" value={confirm} onChangeText={setConfirm} autoCapitalize="characters" autoCorrect={false} />
          <Notice>{failure ?? state?.error}</Notice>
          <Tap disabled={pending || confirm.trim().toLowerCase() !== "delete"} onPress={() => void submit({ confirm })} style={[styles.end, confirm.trim().toLowerCase() !== "delete" && { opacity: 0.4 }]}>
            <T weight="bold" tone="alert" center>{pending ? "Deleting…" : "Delete my account for good"}</T>
          </Tap>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: color.line, borderRadius: radius.md, padding: 16, gap: 16 },
  end: { minHeight: 48, borderWidth: 1, borderColor: color.alert, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", paddingHorizontal: 24 },
});
