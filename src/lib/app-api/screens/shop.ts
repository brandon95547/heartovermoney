// The app's Products screens: the same reads as the website's pages of the same path.
import "server-only";
import { z } from "zod";
import { bySlug, byId, nothing, screen } from "@/lib/app-api/screen";
import { myBidLimit } from "@/lib/bidding";
import { getContent } from "@/lib/content";
import { getUser } from "@/lib/dal";
import { readGuestCart } from "@/lib/guest-cart";
import {
  filmForCity, getArtist, getArtwork, getCart, getCity, getEvent, getGuestCart, getLot, getScoreboard, getUnpaidWin,
  listArtworks, listCities, listLots, listOpenLots, myTopBids, search, searchPosts,
} from "@/lib/queries";

async function currentDrop() {
  const c = await getContent(["home.featuredCity", "home.featuredHeadline", "home.featuredText"]);
  const city = c["home.featuredCity"] ? await getCity(c["home.featuredCity"]) : null;
  return city && { slug: city.slug, name: city.name, heroImage: city.heroImage, headline: c["home.featuredHeadline"], text: c["home.featuredText"] };
}

async function newWorks() {
  const user = await getUser();
  const followed = user ? await listArtworks({ followedBy: user.id, limit: 12 }) : [];
  return { followed: followed.length > 0, works: followed.length ? followed : await listArtworks({ limit: 12 }) };
}

const term = z.string().trim().max(60);

export const shop = {
  home: screen(nothing, async () => {
    const [drop, works, lots, cities] = await Promise.all([currentDrop(), newWorks(), listOpenLots(), listCities()]);
    return { drop, ...works, lots, cities };
  }),
  art: screen(bySlug, async ({ slug }) => {
    const art = await getArtwork(slug);
    return art && { art, film: await filmForCity(art.citySlug) };
  }),
  artist: screen(bySlug, async ({ slug }) => {
    const user = await getUser();
    const [artist, works] = await Promise.all([getArtist(slug, user?.id), listArtworks({ artistSlug: slug })]);
    return artist && { artist, works };
  }),
  cities: screen(nothing, listCities),
  city: screen(bySlug, async ({ slug }) => {
    const city = await getCity(slug);
    if (!city) return null;
    const [works, film] = await Promise.all([listArtworks({ citySlug: slug }), filmForCity(slug)]);
    return { city, works, film };
  }),
  cart: screen(nothing, async () => {
    const user = await getUser();
    return user ? getCart(user.id) : getGuestCart(await readGuestCart());
  }),
  auctions: screen(nothing, async () => {
    const [lots, user] = await Promise.all([listLots(), getUser()]);
    const mine = user ? await myTopBids(user.id) : null;
    return lots.map((l) => ({ ...l, myTopCents: mine?.get(l.id) }));
  }),
  lot: screen(byId, async ({ id }) => {
    const [lot, user] = await Promise.all([getLot(id), getUser()]);
    const found = lot && await getEvent(lot.eventSlug);
    if (!found) return null;
    const [score, mine, unpaidOrder] = await Promise.all([
      getScoreboard(found.event), user ? myTopBids(user.id) : null, user ? getUnpaidWin(lot.id, user.id) : null,
    ]);
    const myLimitCents = user ? await myBidLimit(lot.id, user.id) : null;
    return { lot, fundedPercent: score.fundedPercent, myTopCents: mine?.get(lot.id), myLimitCents, unpaidOrder };
  }),
  searchProducts: screen(z.object({ q: term, type: z.enum(["art", "merch", "shoes"]).optional(), available: z.literal("1").optional() }),
    ({ q, type, available }) => search(q, { type, available: !!available })),
  searchPosts: screen(z.object({ q: term }), async ({ q }) => searchPosts(q, (await getUser())?.id)),
};
