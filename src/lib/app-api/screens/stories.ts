// The app's reading screens: films, and the texts the team edits in the admin panel.
import "server-only";
import { z } from "zod";
import { bySlug, nothing, screen } from "@/lib/app-api/screen";
import { getContent, paragraphs } from "@/lib/content";
import { getFilm, listArtists, listFilms } from "@/lib/queries";

export const stories = {
  films: screen(z.object({ kind: z.enum(["music_video", "city_film", "mission_story", "behind_the_scenes"]).optional() }), ({ kind }) => listFilms(kind)),
  film: screen(bySlug, ({ slug }) => getFilm(slug)),
  about: screen(nothing, async () => {
    const [text, artists] = await Promise.all([getContent(["about.intro"]), listArtists()]);
    return { intro: paragraphs(text["about.intro"]), artists };
  }),
  mission: screen(nothing, async () => ({ intro: paragraphs((await getContent(["mission.intro"]))["mission.intro"]) })),
};
