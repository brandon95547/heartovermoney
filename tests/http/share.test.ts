// What a pasted link shows, over HTTP against a running, seeded website (npm run test:http).
import assert from "node:assert/strict";
import { test } from "node:test";

const BASE = process.env.HTTP_TEST_URL ?? "http://localhost:3110";

// A link previewer doesn't run scripts, so the tags have to be in the head it is sent.
async function shared(path: string) {
  const html = await (await fetch(`${BASE}${path}`, { headers: { "User-Agent": "facebookexternalhit/1.1" } })).text();
  const head = html.split("</head>")[0];
  const tag = (name: string) => new RegExp(`property="og:${name}" content="([^"]*)"`).exec(head)?.[1];
  const image = new URL(tag("image") ?? "", BASE);
  // The tags carry SITE_URL; the picture is asked of the site under test.
  const picture = await fetch(new URL(image.pathname + image.search, BASE));
  return { title: tag("title"), description: tag("description"), image: image.pathname, type: picture.headers.get("content-type") };
}

test("the home page shares the site's card", async () => {
  const home = await shared("/");
  assert.ok(home.title && home.description);
  assert.deepEqual([home.image, home.type], ["/share-card.jpg", "image/jpeg"]);
});

test("art and every page of an event share their own picture, as a JPEG", async () => {
  for (const [path, picture] of [
    ["/art/jesus-multiplies", "/share/art/jesus-multiplies"],
    ["/events/charlotte-art-charity", "/share/events/charlotte-art-charity"],
    ["/events/charlotte-art-charity/tickets", "/share/events/charlotte-art-charity"],
  ]) {
    const page = await shared(path);
    assert.ok(page.title && page.description, path);
    assert.deepEqual([page.image, page.type], [picture, "image/jpeg"], path);
  }
});

test("there is no share picture for something that doesn't exist", async () => {
  for (const path of ["/share/art/nothing", "/share/nothing/jesus-multiplies", "/share/constructor/x"]) {
    assert.equal((await fetch(`${BASE}${path}`)).status, 404, path);
  }
});
