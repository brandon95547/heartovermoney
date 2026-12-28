// An event's tickets: the guest's own ticket with its door QR, or the tickets on sale.
import { View } from "react-native";
import { eventDate } from "@/lib/format";
import { useScreen } from "~/lib/use-screen";
import { TicketOffer } from "~/features/events/ticket-offer";
import { color, radius } from "~/theme";
import { Loaded, Page } from "~/ui/page";
import { H, Notice, T } from "~/ui/text";
import { TicketPass } from "~/ui/ticket-pass";

// `won`: just claimed from a giveaway.
export function Tickets({ slug, won }: { slug: string; won: boolean }) {
  const screen = useScreen("tickets", { slug });
  return (
    <Page title="Tickets" back={`/events/${slug}`} screen={screen} style={{ gap: 20 }}>
      <Loaded screen={screen}>
        {({ event, cityName, ticket }) => (
          <>
            <View><H size={20} weight="bold" leading={1.3}>{event.title} · {cityName}</H><T tone="muted">{eventDate(event.startsAt)} · {event.venue}</T></View>
            {ticket ? (
              <>
                {won && <View style={{ borderRadius: radius.md, backgroundColor: color.goTint, padding: 12 }}><Notice good>It&apos;s yours: a free VIP early entry. See you at the door.</Notice></View>}
                <TicketPass ticket={ticket} />
                <T size={12} tone="muted">It&apos;s also in My cards, under your profile.</T>
              </>
            ) : <TicketOffer slug={slug} steps={event.ticketSteps} startsAt={event.startsAt} vipEntryCents={event.vipEntryCents} />}
          </>
        )}
      </Loaded>
    </Page>
  );
}
