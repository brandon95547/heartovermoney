// The app's event screens: the same reads as the website's pages of the same path.
import "server-only";
import { SignInNeeded, bySlug, nothing, screen } from "@/lib/app-api/screen";
import { checkInQr } from "@/lib/check-in";
import { getUser } from "@/lib/dal";
import {
  getEvent, getGiveaway, getNextEvent, getRegistration, getScoreboard, getTicket, listCardOptions, listEventSales, listMenu, listPhotos,
} from "@/lib/queries";
import { buyerName } from "@/lib/scoreboard-names";
import { ticketPrice } from "@/lib/tickets";

export const events = {
  event: screen(bySlug, async ({ slug }) => {
    const [found, user] = await Promise.all([getEvent(slug), getUser()]);
    if (!found) return null;
    const { event } = found;
    const [score, photos, menu, ticket] = await Promise.all([
      getScoreboard(event), listPhotos(event.id, user?.id), listMenu(event.id), user ? getTicket(event.id, user.id) : null,
    ]);
    const price = ticketPrice(event.ticketSteps, event.startsAt);
    return {
      ...found, fundedPercent: score.fundedPercent, committed: score.committed, photos: photos.slice(0, 6), hasMenu: menu.length > 0,
      hasTicket: !!ticket, ticketsFromCents: price ? Math.min(price.cents, event.vipEntryCents) : null,
    };
  }),
  photos: screen(bySlug, async ({ slug }) => {
    const [found, user] = await Promise.all([getEvent(slug), getUser()]);
    return found && listPhotos(found.event.id, user?.id);
  }),
  scoreboard: screen(bySlug, async ({ slug }) => {
    const [found, viewer] = await Promise.all([getEvent(slug), getUser()]);
    if (!found) return null;
    const [score, sales] = await Promise.all([getScoreboard(found.event), listEventSales(found.event.id)]);
    return {
      ...found, score,
      // Names are masked here, before they leave the server.
      sales: sales.map((s) => ({
        id: s.id, soldBy: s.soldBy, label: s.label, artSlug: s.artSlug, lotId: s.lotId,
        buyer: buyerName(s, !!viewer?.isVip), cents: s.unitPriceCents * s.quantity,
      })),
    };
  }),
  menu: screen(bySlug, async ({ slug }) => {
    const found = await getEvent(slug);
    return found && { ...found, items: await listMenu(found.event.id) };
  }),
  tickets: screen(bySlug, async ({ slug }) => {
    const [found, user] = await Promise.all([getEvent(slug), getUser()]);
    if (!found) return null;
    const ticket = user ? await getTicket(found.event.id, user.id) : null;
    return { ...found, ticket: ticket && { ...ticket, qr: ticket.checkedInAt ? null : await checkInQr(ticket.code, 132) } };
  }),
  // The card process for the next event.
  register: screen(nothing, async () => {
    const event = await getNextEvent();
    if (!event) return { event: null };
    const user = await getUser();
    if (!user) throw new SignInNeeded();
    const [registered, options] = await Promise.all([getRegistration(event.id, user.id), listCardOptions(event.id)]);
    return { event, registered: !!registered, options: options.map((o) => o.type) };
  }),
  giveaway: screen(bySlug, async ({ slug }) => {
    const [giveaway, user] = await Promise.all([getGiveaway(slug), getUser()]);
    return giveaway && { giveaway, hasTicket: !!user && !!await getTicket(giveaway.eventId, user.id) };
  }),
};
