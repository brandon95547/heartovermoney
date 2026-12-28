// A partner's giveaway (the link on the cards a partner hands out): the first people to claim get
// a free VIP early entry. Once they're gone, the tickets are offered instead.
import { Redirect } from "expo-router";
import { View } from "react-native";
import { eventDate, money } from "@/lib/format";
import type { ScreenData } from "@/lib/app-api/screens";
import { TicketOffer } from "~/features/events/ticket-offer";
import { useUser } from "~/lib/me";
import { useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { color, radius } from "~/theme";
import { Loaded, Page } from "~/ui/page";
import { Button } from "~/ui/press";
import { H, Notice, T } from "~/ui/text";

export function Giveaway({ slug }: { slug: string }) {
  const screen = useScreen("giveaway", { slug });
  return (
    <Page title="Giveaway" back="/" screen={screen} style={{ gap: 20 }}>
      <Loaded screen={screen}>{(data) => <Offer slug={slug} data={data} />}</Loaded>
    </Page>
  );
}

function Offer({ slug, data: { giveaway: g, hasTicket } }: { slug: string; data: ScreenData<"giveaway"> }) {
  const signedIn = !!useUser();
  const claim = useForm("claimGiveaway");
  // Just claimed: the claim itself leads to the ticket, with its message.
  if (hasTicket && !claim.pending) return <Redirect href={`/events/${g.eventSlug}/tickets`} />;
  const left = Math.max(0, g.cap - g.claimed);
  const offer = <TicketOffer slug={g.eventSlug} steps={g.ticketSteps} startsAt={g.startsAt} vipEntryCents={g.vipEntryCents} />;
  return (
    <>
      <View>
        <T size={12} weight="bold" tone="vip" caps={0.1}>From {g.partner}</T>
        <H size={24} weight="bold" leading={1.25}>{left ? "Your free VIP early entry" : "The giveaway is over"}</H>
        <T tone="muted" style={{ marginTop: 4 }}>{g.eventTitle} · {g.cityName} · {eventDate(g.startsAt)}</T>
      </View>
      {claim.state?.closed ? (
        <><View style={{ borderRadius: radius.md, backgroundColor: color.fog, padding: 12 }}><T>The last one was just claimed. Tickets are still on sale below.</T></View>{offer}</>
      ) : left ? (
        <>
          <T>Thanks for stopping by {g.partner}. Claim your free VIP early entry ({money(g.vipEntryCents)} value) to {g.eventTitle}: {left} of {g.cap} left.</T>
          <Button look="black" disabled={claim.pending} onPress={() => void claim.submit({ slug })}>{claim.pending ? "Claiming…" : "Claim your free VIP early entry"}</Button>
          <Notice>{claim.failure ?? claim.state?.error}</Notice>
          {!signedIn && <T size={12} tone="muted" center>You&apos;ll sign in or make an account first.</T>}
        </>
      ) : (
        <><T>All {g.cap} free VIP entries from {g.partner} have been claimed. Your ticket is still waiting, but the price goes up the longer you wait.</T>{offer}</>
      )}
    </>
  );
}
