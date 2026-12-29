// What a link shows when it is pasted into a message, an email or a social post: the title and
// description of the page (Next fills those in from its metadata) and a picture, the item's own
// where it has one and the logo where it doesn't.
import "server-only";
import path from "node:path";
import type { Metadata } from "next";
import { getArtwork, getCity, getEvent, getFilm, getGiveaway, getLot } from "@/lib/queries";

// The picture of each kind of item, by the key in its page's address. The /share route serves
// only these, so it never hands out a picture that no page is showing.
export const SHARED_PICTURES = {
  art: async (slug: string) => (await getArtwork(slug))?.images[0],
  auctions: async (id: string) => (await getLot(id))?.images[0],
  cities: async (slug: string) => (await getCity(slug))?.heroImage,
  events: async (slug: string) => cityPicture((await getEvent(slug))?.citySlug),
  films: async (slug: string) => (await getFilm(slug))?.poster,
  giveaways: async (slug: string) => SHARED_PICTURES.events((await getGiveaway(slug))?.eventSlug ?? ""),
};

const cityPicture = async (slug?: string) => (slug ? (await getCity(slug))?.heroImage : undefined);

const site = { siteName: "Heart Over Money", type: "website" } as const;

// The site's own card, for every page without a picture of its own.
export const siteShare: Metadata["openGraph"] = {
  ...site, images: [{ url: "/share-card.jpg", width: 1200, height: 630, alt: "Heart Over Money" }],
};

// The Open Graph tags for one item's page. A page that sets these replaces the site's, not adds
// to them. The picture's file name is in the address, so a changed picture is fetched again.
export async function itemShare(kind: keyof typeof SHARED_PICTURES, key: string, alt: string): Promise<Metadata["openGraph"]> {
  const picture = await SHARED_PICTURES[kind](key);
  if (!picture) return siteShare;
  return { ...site, images: [{ url: `/share/${kind}/${encodeURIComponent(key)}?v=${encodeURIComponent(path.basename(picture))}`, alt }] };
}
