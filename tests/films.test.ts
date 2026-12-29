// What a film without a video says, before and after its date.
import assert from "node:assert/strict";
import { test } from "node:test";
import { filmSoonLabel, showsFilmDate } from "../src/lib/format";

const now = new Date("2026-12-28T12:00:00Z");
const past = new Date("2026-10-18T16:00:00Z");
const ahead = new Date("2027-01-15T16:00:00Z");

test("a film without a video only premieres soon while its date is ahead", () => {
  assert.equal(filmSoonLabel(ahead, now), "Premieres soon");
  assert.equal(filmSoonLabel(past, now), "Coming soon");
});

test("a passed date is hidden until there is a video", () => {
  assert.equal(showsFilmDate({ videoUrl: null, publishedAt: past }, now), false);
  assert.equal(showsFilmDate({ videoUrl: null, publishedAt: ahead }, now), true);
  assert.equal(showsFilmDate({ videoUrl: "https://example.com/film", publishedAt: past }, now), true);
});
