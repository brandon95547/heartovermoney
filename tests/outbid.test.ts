import assert from "node:assert/strict";
import { test } from "node:test";
import { member } from "./fixtures";
import { db, schema as s } from "@/db";
import { tellOutbid } from "@/lib/outbid";

delete process.env.SMTP_URL; // the email is logged, so the test can read it
delete process.env.SMTP_HOST;

test("an outbid bidder is told on their phone and by email, with a link to the lot", async (t) => {
  const me = await member();
  await db.insert(s.pushTokens).values({ token: `ExponentPushToken[${me.id}]`, userId: me.id });
  const pushed: { to: string; title: string; data: { path: string } }[] = [];
  t.mock.method(globalThis, "fetch", async (_: unknown, init: { body: string }) => {
    pushed.push(...JSON.parse(init.body));
    return Response.json({ data: [{ status: "ok" }] });
  });
  const said = t.mock.method(console, "info", () => {});

  await tellOutbid({ userId: me.id, lotId: "lot-1", title: "Guitar", cents: 12_500 });

  assert.deepEqual(pushed.map((p) => [p.to, p.title, p.data.path]), [[`ExponentPushToken[${me.id}]`, "You've been outbid", "/auctions/lot-1"]]);
  const mail = String(said.mock.calls[0].arguments[0]);
  assert.ok(mail.includes(me.email) && mail.includes("$125") && mail.includes("/auctions/lot-1"));
});
