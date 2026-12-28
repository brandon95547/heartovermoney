// Membership: what it is, how the person's own stands, the tiers, and changing or ending it.
// Joining and the card are done on the website's own pages, which the app opens signed in.
import { Alert, StyleSheet, View } from "react-native";
import type { ScreenData } from "@/lib/app-api/screens";
import { calendarDay, money } from "@/lib/format";
import { CLUB_SEATS, TIERS, tierById } from "@/lib/membership";
import { safeNext, withNext } from "@/lib/next-path";
import { useUser } from "~/lib/me";
import { signInFor } from "~/lib/navigate";
import { useDo, useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Check } from "~/ui/icons";
import { Loaded, Page } from "~/ui/page";
import { Button, Row, Tap, TextLink } from "~/ui/press";
import { H, Notice, T } from "~/ui/text";

type Data = ScreenData<"membership">;
type Own = NonNullable<Data["membership"]>;
type Tier = (typeof TIERS)[number];

const perMonth = (t: Tier) => money(t.cents, { cents: true });

export function Membership({ next: asked }: { next?: string }) {
  const next = safeNext(asked, "");
  const screen = useScreen("membership", {}, { every: (m) => (m.membership?.status === "pending" ? 5 : null) });
  return (
    <Page title="Membership" back="/profile" screen={screen} style={{ gap: 24 }}>
      <View style={{ gap: 12 }}>
        <H size={24} weight="bold" leading={1.2}>What will happen if we completely give God one year of our lives?</H>
        <T tone="muted" leading={1.6}>Monthly support sends the mission to the next city. Limited artwork, real testimonies, visible Gospel impact.</T>
        <T weight="semibold">Any membership makes you a VIP: you can buy art, before and during each event, and get the auctions' early Buy Now deals.</T>
      </View>
      <Loaded screen={screen}>{(data) => <Tiers data={data} next={next} />}</Loaded>
      <View style={[styles.note, { gap: 12 }]}>
        <H weight="bold">Collector Club</H>
        {["Early access to every city drop", "Documentary previews and private livestreams", "First access to artist proofs", "Invitations to selected city experiences"].map((line) => (
          <Row key={line} style={{ gap: 10 }}><Check size={16} color={color.ink} /><T style={{ flex: 1 }}>{line}</T></Row>
        ))}
      </View>
    </Page>
  );
}

function Tiers({ data, next }: { data: Data; next: string }) {
  const user = useUser();
  const { membership } = data;
  const move = useForm("moveTier");
  const tierId = membership && membership.status !== "pending" ? membership.tier : user?.membershipTier ?? null;
  const vip = !!user?.isVip || !!tierId;
  const settled = membership && membership.status !== "pending" ? membership : null;
  return (
    <>
      {membership && <Standing membership={membership} />}
      {!!next && (vip
        ? <Button look="black" to={next}>Continue your purchase</Button>
        : !membership && <View style={[styles.note, { backgroundColor: color.vipTint }]}><T>Choose a membership and you'll go straight back to finish your purchase.</T></View>)}
      <View style={{ gap: 12 }}>
        {TIERS.map((t) => {
          const current = t.id === tierId;
          const tone = current ? "paper" : "ink";
          const canSwitch = settled?.status === "active" && !settled.endsOn && settled.nextTier !== t.id;
          return (
            <Row key={t.id} style={[styles.tier, { borderColor: t.club || current ? color.ink : color.line }, current && { backgroundColor: color.ink }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <T weight="bold" tone={tone}>{t.name}</T>
                <T tone={tone}>{perMonth(t)} / month{t.club && t.id !== "seven_hundred_club" ? " · 700 Club" : ""}</T>
                {seats(t, data) && <T size={12} tone={tone} style={{ opacity: 0.8 }}>{seats(t, data)}</T>}
              </View>
              {current ? <T size={12} weight="bold" caps={0.1} tone="paper">Your tier</T>
                : settled?.nextTier === t.id ? <T size={12} weight="bold" caps={0.1}>Next month</T>
                : !membership && !tierId ? (
                  <Button look={t.club ? "black" : "outline"} height={44} label={`Choose ${t.name}`} to={user ? joinLink(t.id, next) : signInFor(next ? withNext("/membership", next) : "/membership")}>{user ? "Choose" : "Sign in"}</Button>
                ) : canSwitch && (
                  <Button look="outline" height={44} label={`Switch to ${t.name}`} disabled={move.pending} onPress={() => sure(`Move to ${t.name} at $${t.cents / 100} a month?`, "It starts with your next payment.", "Switch", () => void move.submit({ tier: t.id }))}>Switch</Button>
                )}
            </Row>
          );
        })}
        <Notice>{move.failure ?? move.state?.error}</Notice>
      </View>
      {settled ? <Manage membership={settled} stay={() => void move.submit({ tier: settled.tier })} busy={move.pending} />
        : !membership && user?.membershipTier && <End question="End your membership now?" detail="It was given to you by the team, so nothing is charged." />}
    </>
  );
}

const joinLink = (tier: string, next: string) => (next ? withNext(`/membership/join/${tier}`, next) : `/membership/join/${tier}`);

function seats(t: Tier, { clubSeatsTaken, sponsorSeatsTaken }: Data): string | null {
  if (t.seats) return `${Math.max(0, t.seats - sponsorSeatsTaken)} of ${t.seats} seats left`;
  return t.id === "seven_hundred_club" ? `or $${(t.cents * 12) / 100} a year · ${Math.max(0, CLUB_SEATS - clubSeatsTaken)} of ${CLUB_SEATS} seats left` : null;
}

const sure = (title: string, text: string, yes: string, act: () => void, ends = false) =>
  Alert.alert(title, text, [{ text: "Not now", style: "cancel" }, { text: yes, style: ends ? "destructive" : "default", onPress: act }]);

function Standing({ membership: m }: { membership: Own }) {
  if (m.status === "pending") return <View style={styles.note}><T weight="semibold">Your first payment is being confirmed.</T><T tone="muted">This usually takes a few seconds. The page updates by itself.</T></View>;
  if (m.status === "past_due") {
    return (
      <View style={[styles.note, { backgroundColor: color.alertTint, gap: 12 }]}>
        <T><T weight="bold">Your last payment didn't go through.</T> Pay it to keep your membership. A new card is used from the next payment on.</T>
        {!!m.openInvoiceUrl && <Button look="black" to={m.openInvoiceUrl}>Pay it now</Button>}
      </View>
    );
  }
  const next = tierById(m.nextTier);
  return (
    <View style={styles.note}>
      {m.endsOn ? <T>Your membership ends on <T weight="bold">{calendarDay(m.endsOn)}</T> and won't be charged again.</T>
        : <T>Your membership renews by itself.{m.paidThrough ? <> It's paid through <T weight="bold">{calendarDay(m.paidThrough)}</T>.</> : null}{next ? <> Then you move to <T weight="bold">{next.name}</T>.</> : null}</T>}
    </View>
  );
}

function Manage({ membership: m, stay, busy }: { membership: Own; stay: () => void; busy: boolean }) {
  const resume = useDo("resumeMembership");
  if (m.endsOn) {
    return (
      <View style={{ gap: 8 }}>
        <Button look="black" disabled={resume.pending} onPress={() => void resume.act()}>Keep my membership</Button>
        <Notice>{resume.failure ?? resume.state?.error}</Notice>
      </View>
    );
  }
  const current = tierById(m.tier);
  return (
    <View style={{ gap: 16 }}>
      {m.nextTier && current && <Button look="outline" disabled={busy} onPress={stay}>{`Stay on ${current.name}`}</Button>}
      <Row style={{ gap: 12 }}>
        <T style={{ flex: 1 }}>{m.cardLabel ? `Paid with ${m.cardLabel}` : "Your card"}</T>
        <TextLink to="/membership/card">Change card</TextLink>
      </Row>
      <End question="Cancel your membership?" detail="You stay a member to the end of the month you paid for." />
    </View>
  );
}

function End({ question, detail }: { question: string; detail: string }) {
  const { act, pending, failure, state } = useDo("endMembership");
  return (
    <View>
      <Tap disabled={pending} onPress={() => sure(question, detail, "End membership", () => void act(), true)} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
        <T tone="muted" style={{ textDecorationLine: "underline" }}>Cancel membership</T>
      </Tap>
      <Notice>{failure ?? state?.error}</Notice>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { backgroundColor: color.fog, borderRadius: radius.md, padding: 16, gap: 4 },
  tier: { borderWidth: 1, borderRadius: radius.md, padding: 16, gap: 12 },
});
