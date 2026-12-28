// "Forgot details?": asks for a link to set a new password. The link opens on the website.
import { useState } from "react";
import { View } from "react-native";
import { goBack } from "~/lib/navigate";
import { useForm } from "~/lib/use-action";
import { Field } from "~/ui/field";
import { Logo } from "~/ui/logo";
import { Page } from "~/ui/page";
import { Button } from "~/ui/press";
import { Notice, T } from "~/ui/text";

export function Forgot() {
  const { state, pending, failure, submit } = useForm("requestPasswordReset");
  const [email, setEmail] = useState("");
  const back = () => goBack("/signin");
  return (
    <Page title="Forgot details" back="/signin" style={{ paddingHorizontal: 32, gap: 16 }}>
      <View style={{ alignItems: "center", paddingVertical: 28 }}><Logo size={86} /></View>
      {state?.sent ? (
        <View accessibilityLiveRegion="polite" style={{ gap: 16 }}>
          <T weight="semibold" center>Check your email</T>
          <T tone="muted" center>If an account uses that address, we’ve sent it a link to set a new password. The link works once, for an hour.</T>
          <Button look="outline" onPress={back}>Back to sign in</Button>
        </View>
      ) : (
        <>
          <T tone="muted" center>Enter the email you signed up with and we’ll send you a link to set a new password.</T>
          <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="emailAddress" returnKeyType="send" onSubmitEditing={() => submit({ email: email.trim() })} />
          <Notice>{failure ?? state?.error}</Notice>
          <Button look="black" caps={0.2} disabled={pending} onPress={() => submit({ email: email.trim() })}>{pending ? "Sending…" : "Send the link"}</Button>
        </>
      )}
    </Page>
  );
}
