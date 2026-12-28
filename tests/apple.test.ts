// The link with Sign in with Apple: kept at sign-in, and ended at Apple when the account is deleted.
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { test } from "node:test";
import { decodeJwt, decodeProtectedHeader } from "jose";
import { eq } from "drizzle-orm";
import { member } from "./fixtures";
import { db, schema as s } from "@/db";
import { endAppleLinks, keepAppleLink } from "@/lib/apple-links";
import { deleteAccount } from "@/lib/delete-account";

const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256", privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
Object.assign(process.env, {
  SITE_URL: "https://heart.test", APPLE_APP_ID: "test.app", APPLE_SERVICE_ID: "test.web",
  APPLE_TEAM_ID: "TEAM", APPLE_KEY_ID: "KEY", APPLE_PRIVATE_KEY: Buffer.from(privateKey).toString("base64"),
});

// Apple, behind `fetch`: what it was asked, and whether it is answering.
const asked: { path: string; form: Record<string, string> }[] = [];
let down = false;
globalThis.fetch = (async (url: string, init: RequestInit) => {
  const path = new URL(url).pathname, form = Object.fromEntries(init.body as URLSearchParams) as Record<string, string>;
  asked.push({ path, form });
  if (down) return new Response("{}", { status: 503 });
  return new Response(path === "/auth/token" ? JSON.stringify({ refresh_token: `refresh-${form.code}` }) : null);
}) as typeof fetch;

const linkOf = async (id: string) => (await db.select({ link: s.users.appleLink }).from(s.users).where(eq(s.users.id, id)))[0].link;

test("deleting an account ends its link at Apple, with the id the link was made with", async () => {
  const me = await member();
  await keepAppleLink(me.id, "one", "app");
  assert.deepEqual(await linkOf(me.id), { clientId: "test.app", refreshToken: "refresh-one" });
  await deleteAccount(me.id);
  const { path, form } = asked.at(-1)!;
  assert.deepEqual([path, form.client_id, form.token], ["/auth/revoke", "test.app", "refresh-one"]);
  assert.equal(decodeProtectedHeader(form.client_secret).kid, "KEY");
  const { iss, sub, aud } = decodeJwt(form.client_secret);
  assert.deepEqual([iss, sub, aud], ["TEAM", "test.app", "https://appleid.apple.com"]);
  assert.equal(await linkOf(me.id), null);
});

test("the website's sign-in sends its return address, the app's doesn't", async () => {
  const me = await member();
  await keepAppleLink(me.id, "web", "website");
  assert.equal(asked.at(-1)!.form.redirect_uri, "https://heart.test/auth/apple/callback");
  await keepAppleLink(me.id, "app", "app");
  assert.equal(asked.at(-1)!.form.redirect_uri, undefined);
});

test("when Apple doesn't answer, the account is still deleted and the link is ended later", async () => {
  const [me, staying] = [await member(), await member()];
  await keepAppleLink(me.id, "two", "website");
  await keepAppleLink(staying.id, "three", "app");
  down = true;
  await deleteAccount(me.id);
  assert.ok((await db.select().from(s.users).where(eq(s.users.id, me.id)))[0].deletedAt);
  assert.ok(await linkOf(me.id));
  down = false;
  await endAppleLinks();
  assert.equal(await linkOf(me.id), null);
  assert.ok(await linkOf(staying.id));
});
