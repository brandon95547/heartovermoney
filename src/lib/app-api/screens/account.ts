// The app's screens about the person signed in: what they own, bought, hold tickets for and pay.
import "server-only";
import QRCode from "qrcode";
import { SignInNeeded, byId, nothing, screen } from "@/lib/app-api/screen";
import { listBlocked } from "@/lib/blocks";
import { checkInQr } from "@/lib/check-in";
import { getUser } from "@/lib/dal";
import { getMembership } from "@/lib/payments/memberships";
import {
  clubSeatsTaken, filmForCity, getCart, getCertificate, getGuestCart, getNextEvent, getOwnOrder, listMyCards, listMyTickets, listOrders, listSellerSales, listVault,
  orderResults, tierSeatsTaken,
} from "@/lib/queries";
import { readGuestCart } from "@/lib/guest-cart";
import { renewedToken } from "@/lib/session";
import { siteUrl } from "@/lib/site";

async function signedIn() {
  const user = await getUser();
  if (!user) throw new SignInNeeded();
  return user;
}

export const account = {
  // Asked for whenever the app opens: who is signed in, and a fresh token when theirs is ageing.
  me: screen(nothing, async () => {
    const [user, event] = await Promise.all([getUser(), getNextEvent()]);
    const items = user ? await getCart(user.id) : await getGuestCart(await readGuestCart());
    return { user, postsHome: event ? `/events/${event.slug}` : "/events", cartCount: items.reduce((n, i) => n + i.quantity, 0), token: user ? await renewedToken() : undefined };
  }),
  profile: screen(nothing, async () => {
    const user = await signedIn();
    const [orders, sales] = await Promise.all([listOrders(user.id), listSellerSales(user.id)]);
    return { orders, sales };
  }),
  // Both kept on the phone, so they open at the door without signal.
  passes: screen(nothing, async () => {
    const user = await signedIn();
    const [cards, tickets] = await Promise.all([listMyCards(user.id), listMyTickets(user.id)]);
    return {
      cards: await Promise.all(cards.map(async (c) => ({ ...c, qr: c.fulfillment === "pickup" && !c.checkedInAt ? await checkInQr(c.code, 132) : null }))),
      tickets: await Promise.all(tickets.map(async (t) => ({ ...t, qr: t.checkedInAt ? null : await checkInQr(t.code, 132) }))),
    };
  }),
  vault: screen(nothing, async () => listVault((await signedIn()).id)),
  blocked: screen(nothing, async () => listBlocked((await signedIn()).id)),
  order: screen(byId, async ({ id }) => {
    const found = await getOwnOrder(id, (await signedIn()).id);
    return found && { ...found, ...await orderResults(found.order) };
  }),
  // Anyone can open a certificate; who owns it is said only to the owner.
  certificate: screen(byId, async ({ id }) => {
    const [found, user] = await Promise.all([getCertificate(id), getUser()]);
    if (!found) return null;
    const { ownerId, ...certificate } = found;
    const [film, qr] = await Promise.all([
      filmForCity(found.citySlug), QRCode.toString(`${siteUrl()}/cities/${found.citySlug}`, { type: "svg", margin: 0, width: 132 }),
    ]);
    return { certificate: { ...certificate, statusNote: undefined }, yours: !!user && user.id === ownerId, film, qr };
  }),
  membership: screen(nothing, async () => {
    const [user, taken, sponsors] = await Promise.all([getUser(), clubSeatsTaken(), tierSeatsTaken("mission_sponsor")]);
    const m = user && await getMembership(user.id);
    return {
      membership: m && { tier: m.tier, status: m.status, endsOn: m.endsOn, paidThrough: m.paidThrough, nextTier: m.nextTier, cardLabel: m.cardLabel, openInvoiceUrl: m.openInvoiceUrl },
      clubSeatsTaken: taken, sponsorSeatsTaken: sponsors,
    };
  }),
};
