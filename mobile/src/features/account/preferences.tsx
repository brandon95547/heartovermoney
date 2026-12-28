// The parts of Settings that are switched: email, being listed, being named, the phone's own
// notifications, and the people blocked.
import { useEffect, useState } from "react";
import { AppState, Linking, StyleSheet, Switch, View } from "react-native";
import * as Notifications from "expo-notifications";
import type { ScreenData } from "@/lib/app-api/screens";
import { allowed, askForNotifications } from "~/lib/notifications";
import { useForm } from "~/lib/use-action";
import { color } from "~/theme";
import { Button, Row, Tap } from "~/ui/press";
import { Notice, T } from "~/ui/text";
import { Answer, type SignedIn } from "~/features/account/personal";

export function Preferences({ user }: { user: SignedIn }) {
  const [on, setOn] = useState({ emailUpdates: user.emailUpdates, listedAsAttendee: user.listedAsAttendee, showOnScoreboard: user.showOnScoreboard });
  const { submit, pending, state, failure } = useForm("updatePreferences");
  const field = (name: keyof typeof on) => ({ value: on[name], onChange: (v: boolean) => setOn({ ...on, [name]: v }) });
  // As a form sends them: a switch that is off isn't sent.
  const save = () => void submit(Object.fromEntries(Object.entries(on).filter(([, v]) => v).map(([k]) => [k, "on"])));
  return (
    <View style={{ gap: 20 }}>
      <Setting label="Email me about new drops and events" hint="City drops, VIP early access and the next event." {...field("emailUpdates")} />
      <Setting label="Show me in the attendee list" hint="Other guests at an event you register for can see your name and the line about you in the Connections Messenger." {...field("listedAsAttendee")} />
      <Setting label="Show my name on Tonight's Scoreboard" hint="When off, your purchases show as @######## to everyone." {...field("showOnScoreboard")} />
      <Answer state={state} failure={failure} />
      <Button look="outline" disabled={pending} onPress={save}>{pending ? "Saving…" : "Save preferences"}</Button>
    </View>
  );
}

function Setting({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row style={{ gap: 16 }}>
      <View style={{ flex: 1 }}><T weight="semibold">{label}</T><T size={12} tone="muted">{hint}</T></View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} accessibilityHint={hint} trackColor={{ true: color.ink, false: color.mist }} />
    </Row>
  );
}

// Whether this phone may show notifications. Once refused, only the phone's own settings can
// allow them again, so that is where the button leads.
export function PhoneNotifications() {
  const status = allowed.use();
  useEffect(() => {
    const read = () => void Notifications.getPermissionsAsync().then(allowed.set);
    read();
    const back = AppState.addEventListener("change", (s) => { if (s === "active") read(); });
    return () => back.remove();
  }, []);
  if (!status) return null;
  const canAsk = !status.granted && status.canAskAgain;
  return (
    <Row style={{ gap: 16 }}>
      <View style={{ flex: 1 }}>
        <T weight="semibold">Notifications on this phone</T>
        <T size={12} tone="muted">{status.granted ? "On: new messages, auctions you win and event reminders." : "Off. Turn them on for new messages, auctions you win and event reminders."}</T>
      </View>
      <Tap onPress={() => (canAsk ? void askForNotifications() : void Linking.openSettings())} style={styles.small}><T weight="semibold" style={styles.link}>{canAsk ? "Turn on" : "Change"}</T></Tap>
    </Row>
  );
}

export function Blocked({ people }: { people: ScreenData<"blocked"> }) {
  const { submit, pending, failure } = useForm("unblockPerson");
  return (
    <View>
      {people.map((p) => (
        <Row key={p.username} style={styles.person}>
          <T style={{ flex: 1 }}>{p.displayName} · @{p.username}</T>
          <Tap accessibilityLabel={`Unblock ${p.displayName}`} disabled={pending} onPress={() => void submit({ username: p.username })} style={styles.small}><T weight="semibold" style={styles.link}>Unblock</T></Tap>
        </Row>
      ))}
      <Notice>{failure}</Notice>
    </View>
  );
}

const styles = StyleSheet.create({
  person: { gap: 12, borderBottomWidth: 1, borderColor: color.line },
  small: { minHeight: 44, justifyContent: "center", paddingLeft: 12 },
  link: { textDecorationLine: "underline" },
});
