// The parts of Settings that are typed: name, the line about them, address, and the password.
import { useState } from "react";
import { View } from "react-native";
import type { useUser } from "~/lib/me";
import { useForm } from "~/lib/use-action";
import { Field, PasswordField } from "~/ui/field";
import { Button } from "~/ui/press";
import { Notice } from "~/ui/text";

export type SignedIn = NonNullable<ReturnType<typeof useUser>>;

export function Personal({ user }: { user: SignedIn }) {
  const [name, setName] = useState(user.displayName);
  const [tagline, setTagline] = useState(user.tagline ?? "");
  const [address, setAddress] = useState(user.shipAddress ?? "");
  const { submit, pending, state, failure } = useForm("updateProfile");
  return (
    <View style={{ gap: 16 }}>
      <Field above label="Name" value={name} onChangeText={setName} maxLength={60} autoComplete="name" textContentType="name" />
      <Field above label="About you" value={tagline} onChangeText={setTagline} maxLength={80} placeholder="e.g. joyful enthusiast" />
      <Field above label="Shipping address" value={address} onChangeText={setAddress} maxLength={300} multiline autoComplete="street-address" textContentType="fullStreetAddress" placeholder="Used when you have art or a card shipped" />
      <Answer state={state} failure={failure} />
      <Button look="black" disabled={pending} onPress={() => void submit({ displayName: name, tagline, shipAddress: address })}>{pending ? "Saving…" : "Save"}</Button>
    </View>
  );
}

export function Password({ email }: { email: string }) {
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const { submit, pending, state, failure } = useForm("changePassword", { onDone: ({ result }) => { if (result?.ok) { setCurrent(""); setPassword(""); } } });
  return (
    <View style={{ gap: 16 }}>
      <PasswordField above label="Current password" value={current} onChangeText={setCurrent} autoComplete="current-password" textContentType="password" />
      <PasswordField above label="New password" value={password} onChangeText={setPassword} autoComplete="new-password" textContentType="newPassword" passwordRules="minlength: 8;" hint="At least 8 characters" accessibilityHint={`For ${email}`} />
      <Answer state={state} failure={failure} />
      <Button look="outline" disabled={pending || !current || password.length < 8} onPress={() => void submit({ current, password })}>{pending ? "Changing…" : "Change password"}</Button>
    </View>
  );
}

// How saving went, in the website's words.
export function Answer({ state, failure }: { state?: { ok?: string; error?: string }; failure?: string }) {
  const wrong = failure ?? state?.error;
  return wrong ? <Notice>{wrong}</Notice> : <Notice good>{state?.ok}</Notice>;
}
