// Sign in and create account: the mark, email and password, a black button, Google and Apple,
// and the way to the other form underneath.
import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { StyleSheet, View, type TextInputInstance } from "react-native";
import { safeNext, withNext } from "@/lib/next-path";
import { goToTab } from "~/lib/navigate";
import { useForm } from "~/lib/use-action";
import { Check } from "~/ui/icons";
import { Field, PasswordField } from "~/ui/field";
import { Logo } from "~/ui/logo";
import { Page } from "~/ui/page";
import { Button, Go, Tap, TextLink } from "~/ui/press";
import { Notice, T } from "~/ui/text";
import { OutsideSignIn } from "~/features/auth/outside";

const WORDS = {
  signIn: { go: "Sign in", going: "Signing in…" },
  signUp: { go: "Create account", going: "Creating account…" },
} as const;

export function SignIn({ create = false }: { create?: boolean }) {
  const next = safeNext(useLocalSearchParams<{ next?: string }>().next);
  const action = create ? "signUp" : "signIn";
  const { state, pending, failure, submit } = useForm(action);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const passwordInput = useRef<TextInputInstance>(null);
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const send = () => submit({ email: email.trim(), password, next });
  return (
    <Page padded={false} style={styles.page}>
      <Tap accessibilityRole="link" onPress={() => goToTab("/")} style={styles.skip}><T>Skip</T></Tap>
      <View style={styles.mark}><Logo size={104} /></View>
      <View style={{ gap: 16 }}>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" textContentType="username"
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordInput.current?.focus()} right={valid && <View style={styles.check}><Check size={16} color="#111111" strokeWidth={2.5} /></View>} />
        <PasswordField inputRef={passwordInput} label="Your password" value={password} onChangeText={setPassword} autoComplete={create ? "new-password" : "current-password"} textContentType={create ? "newPassword" : "password"} returnKeyType="go" onSubmitEditing={send} />
        <Notice>{failure ?? state?.error}</Notice>
        <Button look="black" caps={0.2} disabled={pending} onPress={send}>{WORDS[action][pending ? "going" : "go"]}</Button>
        {!create && <Go to="/reset-password" style={styles.forgot}><T size={12} weight="semibold" tone="muted" caps={0.15}>Forgot details?</T></Go>}
        <OutsideSignIn next={next} />
        {create
          ? <T center>Already have an account? <TextLink to={withNext("/signin", next)}>Sign in</TextLink></T>
          : <Button look="outline" caps={0.2} to={withNext("/signup", next)}>Create account</Button>}
        <T size={12} tone="muted" center>By going on you agree to our <TextLink size={12} to="/terms">terms</TextLink> and <TextLink size={12} to="/privacy">privacy policy</TextLink>.</T>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 32, paddingBottom: 40 },
  skip: { alignSelf: "flex-end", minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "center" },
  mark: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 40 },
  check: { width: 28, height: 28, marginRight: 10, borderRadius: 6, alignItems: "center", justifyContent: "center", experimental_backgroundImage: "linear-gradient(#7fd58b, #4fba5f)" },
  forgot: { alignSelf: "center", minHeight: 44, justifyContent: "center" },
});
