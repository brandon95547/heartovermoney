// Whether the item a public page's address names exists. Only the sections listed here are
// looked up: orders and chat are private, and their pages say themselves what a visitor may see.
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

const COUNT: Record<string, (key: string) => Promise<number>> = {
  art: async (key) => db.$count(s.artworks, eq(s.artworks.slug, key)),
  artists: async (key) => db.$count(s.artists, eq(s.artists.slug, key)),
  cities: async (key) => db.$count(s.cities, eq(s.cities.slug, key)),
  films: async (key) => db.$count(s.films, eq(s.films.slug, key)),
  events: async (key) => db.$count(s.events, eq(s.events.slug, key)),
  giveaways: async (key) => db.$count(s.giveaways, eq(s.giveaways.slug, key)),
  certificates: async (key) => db.$count(s.editions, eq(s.editions.certificateCode, key)),
  auctions: async (key) => (UUID.test(key) ? db.$count(s.lots, eq(s.lots.id, key)) : 0),
};

export async function itemExists(section: string, key: string) {
  const count = COUNT[section];
  return !count || (await count(key)) > 0;
}
