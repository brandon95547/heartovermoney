// Contact: a message to the team, answered by email.
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useUser } from "~/lib/me";
import { useForm } from "~/lib/use-action";
import { color, radius } from "~/theme";
import { Field } from "~/ui/field";
import { Page } from "~/ui/page";
import { Button } from "~/ui/press";
import { H, Notice, T } from "~/ui/text";

export function Contact() {
  const user = useUser();
  const [name, setName] = useState(user?.displayName ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [message, setMessage] = useState("");
  const { submit, pending, state, failure } = useForm("sendContactMessage");
  if (state?.sent) {
    return (
      <Page title="Contact" back="/about" style={{ gap: 20 }}>
        <View style={styles.sent} accessibilityLiveRegion="polite">
          <H weight="bold" size={16}>Thank you. Your message is on its way.</H>
          <T tone="muted">We'll reply to the email you gave.</T>
        </View>
        <Button look="outline" to="/">Back to the collections</Button>
      </Page>
    );
  }
  return (
    <Page title="Contact" back="/about" style={{ gap: 16 }}>
      <T tone="muted" leading={1.6}>Questions about a piece, an order or an event, or want to partner with us on a city campaign? Send a message and the team will write back.</T>
      <Field above label="Your name" value={name} onChangeText={setName} maxLength={100} autoComplete="name" textContentType="name" />
      <Field above label="Email" value={email} onChangeText={setEmail} autoComplete="email" textContentType="emailAddress" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
      <Field above label="Message" value={message} onChangeText={setMessage} multiline maxLength={4000} placeholder="Your message" style={{ minHeight: 150 }} />
      <Notice>{failure ?? state?.error}</Notice>
      <Button look="black" disabled={pending} onPress={() => void submit({ name, email, message })}>{pending ? "Sending…" : "Send"}</Button>
    </Page>
  );
}

const styles = StyleSheet.create({ sent: { backgroundColor: color.fog, borderRadius: radius.md, padding: 20, gap: 4 } });
