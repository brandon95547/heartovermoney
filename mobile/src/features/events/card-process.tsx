// The card process for the next event, step by step: pick the collector card you'll get at the
// door; draw the Joker and there are two minutes to choose between a gift card and keeping it;
// then a line about yourself, and the door or the mail. The Joker's clock and choice are kept on
// the server, so opening the app again can't restart it.
import { useCallback, useEffect, useState } from "react";
import { Alert, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import { eventDate } from "@/lib/format";
import { VIP_FROM } from "@/lib/membership";
import type { ScreenData } from "@/lib/app-api/screens";
import { Registered } from "~/features/events/registered";
import { ApiError, run } from "~/lib/api";
import { useUser } from "~/lib/me";
import type { useForm } from "~/lib/use-action";
import { color, font, mono, radius, size } from "~/theme";
import { CardFace } from "~/ui/card-face";
import { ArrowLeft, ArrowRight } from "~/ui/icons";
import { useColumn } from "~/ui/picture";
import { Button, Row, Tap, TextLink } from "~/ui/press";
import { H, T } from "~/ui/text";

type Register = Extract<ScreenData<"register">, { registered: boolean }>;
type Card = Register["options"][number];
type JokerChoice = "kept" | "gift_card";

export const registerPlace = (e: Register["event"]) => `${e.cityName}, ${e.cityState}`;

export function CardProcess({ event, options, register, forChat }: Pick<Register, "event" | "options"> & {
  register: ReturnType<typeof useForm<"registerForEvent">>;
  // Sent here by the Chat icon: say why registering comes first.
  forChat: boolean;
}) {
  const user = useUser();
  const short = useWindowDimensions().height < 480;
  const [favorite, setFavorite] = useState<Card | null>(null);
  const [joker, setJoker] = useState<{ deadline: number | null; choice: JokerChoice | null; late: boolean }>({ deadline: null, choice: null, late: false });
  const [tagline, setTagline] = useState(user?.tagline ?? "");
  const [ship, setShip] = useState(false);
  const [address, setAddress] = useState(user?.shipAddress ?? "");
  const [terms, setTerms] = useState(false);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const { state, pending, failure, submit } = register;
  const expire = useCallback(() => setJoker((j) => (j.choice ? j : { ...j, choice: "kept", late: true })), []);

  const steps = favorite?.isJoker ? ["favorite", "joker", "about", "claim"] as const : ["favorite", "about", "claim"] as const;
  const step = steps[index];
  const canGoOn = !busy && (step === "favorite" ? !!favorite : step === "joker" ? !!joker.choice : step === "about");

  if (state?.done) return <Registered {...state.done} event={event} />;

  const ask = async (what: () => Promise<void>) => {
    setBusy(true);
    try { await what(); } catch (e) { Alert.alert("That didn't go through", e instanceof ApiError ? e.message : "Please try again."); }
    setBusy(false);
  };
  const pick = (t: Card) => { setFavorite(t); if (!t.isJoker) setJoker((j) => ({ ...j, choice: null })); };
  const next = () => ask(async () => {
    if (steps[index + 1] === "joker" && !joker.choice) {
      const timer = (await run("startJokerTimer", event.id)).result;
      // The server's deadline, moved onto this phone's clock.
      setJoker({ deadline: timer ? Date.now() + (timer.deadline - timer.now) : Date.now(), choice: timer?.choice ?? null, late: false });
    }
    setIndex((i) => i + 1);
  });
  const choose = (c: JokerChoice) => ask(async () => {
    const result = (await run("chooseJoker", event.id, c)).result;
    if (result) setJoker((j) => ({ ...j, ...result }));
  });

  const body = {
    favorite: () => (
      <>
        <View><T size={12} tone="paper" center caps={0.1}>Welcome to {event.title} · {registerPlace(event)}</T><T size={12} tone="paper" center>{eventDate(event.startsAt)}</T></View>
        <Title short={short}>Select your favorite</Title>
        <Cards options={options} picked={favorite} onPick={pick} short={short} />
        <T size={short ? 12 : 14} weight="semibold" tone="paper" center>This is the card you&apos;ll get at the door. Every card is a collector&apos;s item.</T>
      </>
    ),
    joker: () => (
      <>
        <Title short={short}>We all play a game of chance</Title>
        {joker.choice ? (
          <T size={18} weight="semibold" tone="paper" center accessibilityLiveRegion="polite">
            {joker.late ? "Time ran out, so you're keeping the Joker." : joker.choice === "kept" ? "You're keeping the Joker." : "You're taking the $20 gift card."}
          </T>
        ) : (
          <View style={{ gap: 16 }}>
            <T tone="paper" center>You drew the Joker. Decide before the clock runs out.</T>
            {joker.deadline !== null && <Countdown deadline={joker.deadline} onExpire={expire} />}
            {/* The two look alike on purpose: nothing should hint that keeping it is better. */}
            <View style={{ gap: 8 }}>
              <Button look="light" disabled={busy} onPress={() => void choose("gift_card")}>Redeem it for a $20 gift card</Button>
              <T size={12} tone="paper" center>Guaranteed, to spend at the event.</T>
            </View>
            <Button look="light" disabled={busy} onPress={() => void choose("kept")}>Keep the Joker</Button>
          </View>
        )}
      </>
    ),
    about: () => (
      <>
        <Title short={short}>Tell us about yourself</Title>
        <T tone="paper" center>A line about you, shown with your name to the other guests.</T>
        <TextInput value={tagline} onChangeText={setTagline} maxLength={80} placeholder="e.g. joyful enthusiast" placeholderTextColor={color.muted} accessibilityLabel="About you" returnKeyType="done" style={styles.input} />
        {!user?.isVip && (
          <View style={styles.upgrade}>
            <T size={12} weight="bold" tone="paper" caps={0.1}>VIP upgrade</T>
            <T tone="paper">Any membership from {VIP_FROM} a month makes you a VIP: buy the limited-edition art before the event, and take the auction&apos;s early Buy Now deals.</T>
            <T tone="paper"><TextLink to="/membership" tone="paper">See memberships</TextLink></T>
          </View>
        )}
      </>
    ),
    claim: () => (
      <>
        <Title short={short}>Claim your card</Title>
        <Row accessibilityRole="radiogroup" accessibilityLabel="How you get your card" style={{ gap: 12 }}>
          {([[false, "At the door"], [true, "Ship it to me"]] as const).map(([v, label]) => (
            <Tap key={label} accessibilityRole="radio" accessibilityState={{ checked: ship === v }} onPress={() => setShip(v)} style={[styles.way, ship === v && styles.picked]}>
              <T weight="bold" tone={ship === v ? "ink" : "paper"} center>{label}</T>
            </Tap>
          ))}
        </Row>
        {ship && <TextInput multiline value={address} onChangeText={setAddress} placeholder="Shipping address" placeholderTextColor={color.muted} accessibilityLabel="Shipping address" textContentType="fullStreetAddress" style={[styles.input, styles.address]} />}
        {!!event.terms && (
          <View>
            <Tap accessibilityState={{ expanded: terms }} onPress={() => setTerms(!terms)} style={{ minHeight: 44, justifyContent: "center" }}>
              <T size={12} tone="paper" center>Registering means you agree to the event&apos;s <T size={12} tone="paper" style={{ textDecorationLine: "underline" }}>terms</T>.</T>
            </Tap>
            {terms && event.terms.split("\n").map((line, i) => <T key={i} size={12} tone="paper" style={{ marginBottom: 8 }}>{line}</T>)}
          </View>
        )}
        {!!(failure ?? state?.error) && <T center accessibilityLiveRegion="assertive" style={{ color: color.alertOnDark }}>{failure ?? state?.error}</T>}
        <Button look="light" disabled={pending} onPress={() => void submit({ eventId: event.id, favorite: favorite?.id, tagline, fulfillment: ship ? "ship" : "pickup", address })}>{pending ? "Saving…" : "Finish"}</Button>
      </>
    ),
  }[step];

  const back = (
    <Tap accessibilityLabel="Back" disabled={index === 0 || pending} onPress={() => setIndex((i) => i - 1)} style={[styles.back, index === 0 && styles.off]}><ArrowLeft size={20} color={color.paper} /></Tap>
  );
  const on = <Tap accessibilityLabel="Next" disabled={!canGoOn} onPress={() => void next()} style={[styles.next, !canGoOn && styles.off]}><ArrowRight size={20} color={color.ink} /></Tap>;
  const dots = (
    <Row accessible accessibilityRole="image" accessibilityLabel={`Step ${index + 1} of ${steps.length}`} style={{ gap: 8, justifyContent: "center" }}>
      {steps.map((s, i) => <View key={s} style={[styles.dot, i !== index && { opacity: 0.4 }]} />)}
    </Row>
  );
  return (
    <View style={styles.process}>
      {forChat && <T weight="semibold" tone="paper" center>Register for the event with your collector card to open the Connections Messenger.</T>}
      {/* On a phone on its side the arrows stand beside the step, so they stay in view. */}
      <Row style={{ flex: 1, gap: 16 }}>
        {short && back}
        <View style={{ flex: 1, justifyContent: "center", gap: short ? 12 : 32 }}>{body()}</View>
        {short && on}
      </Row>
      {short ? dots : <Row style={{ justifyContent: "space-between" }}>{back}{dots}{on}</Row>}
    </View>
  );
}

const Title = ({ short, children }: { short: boolean; children: string }) => <H size={short ? 16 : 24} weight="bold" tone="paper" caps={0} center leading={1.3}>{children}</H>;

function Cards({ options, picked, onPick, short }: { options: Card[]; picked: Card | null; onPick: (c: Card) => void; short: boolean }) {
  const { width } = useColumn();
  const card = short ? 72 : Math.floor((Math.min(width, size.column) - 48 - 24) / 3);
  return (
    <Row accessibilityRole="radiogroup" accessibilityLabel="Cards" style={{ gap: 12, justifyContent: "center" }}>
      {options.map((t) => {
        const on = picked?.id === t.id;
        return (
          <Tap key={t.id} accessibilityRole="radio" accessibilityLabel={`${t.name} card`} accessibilityState={{ checked: on }} onPress={() => onPick(t)}
            style={on ? { transform: [{ scale: 1.05 }] } : { opacity: 0.85 }}>
            {on && <View style={styles.ring} />}
            <CardFace type={t} width={card} corners={!short} light />
          </Tap>
        );
      })}
    </Row>
  );
}

function Countdown({ deadline, onExpire }: { deadline: number; onExpire: () => void }) {
  const [left, setLeft] = useState(() => Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
  useEffect(() => {
    const id = setInterval(() => {
      const s = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setLeft(s);
      if (s === 0) { clearInterval(id); onExpire(); }
    }, 250);
    return () => clearInterval(id);
  }, [deadline, onExpire]);
  return <T size={48} tone="paper" center leading={1.2} style={{ fontFamily: mono }} accessibilityLabel={`${left} seconds left`}>{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</T>;
}

const styles = StyleSheet.create({
  process: { flex: 1, paddingHorizontal: 24, paddingBottom: 24, gap: 12 },
  input: { minHeight: size.field, borderRadius: radius.md, backgroundColor: color.paper, paddingHorizontal: 20, fontSize: 16, fontFamily: font.regular, color: color.ink },
  address: { minHeight: 96, paddingVertical: 16, textAlignVertical: "top" },
  upgrade: { gap: 6, borderWidth: 1, borderColor: "rgba(255,255,255,0.4)", borderRadius: radius.md, padding: 16 },
  way: { flex: 1, minHeight: 56, borderRadius: radius.pill, borderWidth: 1, borderColor: "rgba(255,255,255,0.5)", alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  picked: { backgroundColor: color.paper, borderColor: color.paper },
  ring: { position: "absolute", top: -4, left: -4, right: -4, bottom: -4, borderWidth: 4, borderColor: color.paper, borderRadius: 10 },
  back: { width: 48, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  next: { width: 80, height: 48, borderRadius: 24, backgroundColor: "rgba(255,255,255,0.7)", alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.3 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.paper },
});
