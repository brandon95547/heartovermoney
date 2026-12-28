// One conversation: the messages, newest at the bottom, and the box to write in.
import { Redirect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet, TextInput, View, type ScrollViewInstance } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { dayAndTime } from "@/lib/format";
import { ApiError, run } from "~/lib/api";
import { readMe } from "~/lib/me";
import { goToTab, signInFor } from "~/lib/navigate";
import { useDo, useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { color, font, radius } from "~/theme";
import { ArrowUp, Check, Plus } from "~/ui/icons";
import { Header, Loaded } from "~/ui/page";
import { useColumn } from "~/ui/picture";
import { IconButton, Row } from "~/ui/press";
import { SafetyMenu } from "~/ui/safety-menu";
import { Notice, T } from "~/ui/text";
import { Chain } from "~/features/chat/icons";

type Open = Extract<ScreenData<"conversation">, { state: "open" }>;

const APART = 15 * 60_000;

export function Conversation({ username }: { username: string }) {
  const screen = useScreen("conversation", { username }, { every: 5 });
  const { width } = useColumn();
  const { data, error } = screen;
  if (error?.status === 401) return <Redirect href={signInFor(`/chat/${username}`) as "/signin"} />;
  if (data?.state === "register") return <Redirect href={"/events?for=chat" as "/events"} />;
  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <Header title={data?.peer.displayName ?? ""} back="/chat" right={data && <Connect peer={data.peer} />} />
      <KeyboardAvoidingView behavior="padding" style={[styles.body, { width }]}>
        <Loaded screen={screen} waiting={<View />}>{(open) => open.state === "open" && <Thread data={open} />}</Loaded>
      </KeyboardAvoidingView>
    </View>
  );
}

function Connect({ peer }: { peer: Open["peer"] }) {
  const { act, pending } = useDo("connectWith");
  if (peer.state === "connected") return <View accessible accessibilityLabel="Connected"><Chain width={32} /></View>;
  if (peer.state === "none" && !peer.canConnect) return null;
  const asked = peer.state === "asked";
  return (
    <IconButton label={asked ? "Asked to connect" : `Connect with ${peer.displayName}`} disabled={pending || asked} onPress={() => void act(peer.username)}>
      <View style={[styles.connect, asked && { backgroundColor: color.charcoal }]}>
        {asked ? <Check size={20} color={color.paper} /> : <Plus size={24} color={color.paper} strokeWidth={1.75} />}
      </View>
    </IconButton>
  );
}

function Thread({ data: { peer, messages } }: { data: Open }) {
  const list = useRef<ScrollViewInstance>(null);
  const placed = useRef(false);
  const last = messages.at(-1)?.id;
  useEffect(() => {
    // Read, now that it is on screen. If that fails, the next message or visit says so again.
    void run("markRead", peer.username).then(readMe).catch((e) => { if (!(e instanceof ApiError)) throw e; });
  }, [last, peer.username]);
  const now = new Date();
  return (
    <>
      <Row style={styles.about}>
        <T tone="muted" numberOfLines={1} style={{ flex: 1 }}>{peer.tagline || `@${peer.username}`}</T>
        <SafetyMenu username={peer.username} onBlocked={() => goToTab("/chat")} />
      </Row>
      <ScrollView ref={list} style={{ flex: 1 }} contentContainerStyle={styles.messages} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => { list.current?.scrollToEnd({ animated: placed.current }); placed.current = true; }}
        onLayout={() => list.current?.scrollToEnd({ animated: false })}>
        {!messages.length && <T tone="muted" center style={{ paddingVertical: 32 }}>Say hello to {peer.displayName.split(" ")[0]}.</T>}
        {messages.map((m, i) => {
          const before = messages[i - 1];
          return (
            <View key={m.id} style={{ gap: 6 }}>
              {(!before || m.createdAt.getTime() - before.createdAt.getTime() > APART) && <T size={12} tone="muted" center style={{ paddingVertical: 8 }}>{dayAndTime(m.createdAt, now)}</T>}
              <View style={[styles.bubble, m.fromMe ? styles.mine : styles.theirs]}>
                <T size={15} leading={1.4} tone={m.fromMe ? "paper" : "ink"} selectable>{m.body}</T>
              </View>
            </View>
          );
        })}
      </ScrollView>
      <Composer to={peer.username} />
    </>
  );
}

function Composer({ to }: { to: string }) {
  const [body, setBody] = useState("");
  const sent = useRef("");
  // What was typed since it was sent stays.
  const { submit, pending, state, failure } = useForm("sendMessage", { onDone: ({ result }) => { if (result?.sent) setBody((now) => (now === sent.current ? "" : now)); } });
  const empty = !body.trim();
  const send = () => { sent.current = body; void submit({ to, body: body.trim() }); };
  return (
    <View style={styles.composer}>
      <Notice>{failure ?? state?.error}</Notice>
      <Row style={{ gap: 8, alignItems: "flex-end" }}>
        <TextInput value={body} onChangeText={setBody} maxLength={2000} multiline placeholder="Message…" accessibilityLabel="Message" placeholderTextColor={color.muted} selectionColor={color.ink} maxFontSizeMultiplier={1.5} style={styles.input} />
        <IconButton label="Send" disabled={pending || empty} onPress={send} style={[styles.send, (pending || empty) && { opacity: 0.4 }]}><ArrowUp size={20} color={color.paper} strokeWidth={2} /></IconButton>
      </Row>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: "center", backgroundColor: color.fog },
  body: { flex: 1, backgroundColor: color.paper },
  connect: { width: 36, height: 36, alignItems: "center", justifyContent: "center", backgroundColor: color.alert },
  about: { minHeight: 44, paddingLeft: 16, borderBottomWidth: 1, borderColor: color.line },
  messages: { padding: 16, gap: 6, flexGrow: 1 },
  bubble: { maxWidth: "80%", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 8 },
  mine: { alignSelf: "flex-end", backgroundColor: color.ink, borderBottomRightRadius: 6 },
  theirs: { alignSelf: "flex-start", backgroundColor: color.fog, borderBottomLeftRadius: 6 },
  composer: { gap: 8, padding: 12, borderTopWidth: 1, borderColor: color.line },
  input: { flex: 1, minHeight: 48, maxHeight: 140, borderRadius: 24, backgroundColor: color.fog, paddingHorizontal: 20, paddingTop: 13, paddingBottom: 13, fontFamily: font.regular, fontSize: 16, color: color.ink },
  send: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: color.ink },
});
