import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { CODES_PER_ADDRESS, CODES_PER_EMAIL, CODE_TRIES, sendEmailCode, takeEmailCode } from "@/lib/email-code";

delete process.env.SMTP_URL; // the email is logged, so the test can read the code

const email = () => `t-${randomUUID()}@heart.test`;

async function send(to: string, address: string = randomUUID()) {
  const said: string[] = [];
  const info = console.info;
  console.info = (m: string) => void said.push(m);
  try {
    const result = await sendEmailCode(to, address);
    return { result, code: /Your code is (\d{6})/.exec(said.join())?.[1] ?? "" };
  } finally {
    console.info = info;
  }
}
const wrong = (code: string) => (code === "000000" ? "000001" : "000000");
// As if the wait between two codes had passed.
const age = (to: string) => db.update(s.emailCodes).set({ createdAt: new Date(Date.now() - 120_000) }).where(eq(s.emailCodes.email, to));

test("a code works once, for its own email", async () => {
  const to = email();
  const { result, code } = await send(to);
  assert.equal(result, "sent");
  assert.equal(await takeEmailCode(email(), code), false);
  assert.equal(await takeEmailCode(to, code), true);
  assert.equal(await takeEmailCode(to, code), false);
});

test("too many wrong tries kill a code", async () => {
  const to = email();
  const { code } = await send(to);
  for (let i = 0; i < CODE_TRIES; i++) assert.equal(await takeEmailCode(to, wrong(code)), false);
  assert.equal(await takeEmailCode(to, code), false);
});

test("a new code replaces the old one, after a wait", async () => {
  const to = email();
  const first = await send(to);
  assert.equal((await send(to)).result, "just sent");
  await age(to);
  const second = await send(to);
  assert.equal(second.result, "sent");
  if (first.code !== second.code) assert.equal(await takeEmailCode(to, first.code), false);
  assert.equal(await takeEmailCode(to, second.code), true);
});

test("an expired code is refused", async () => {
  const to = email();
  const { code } = await send(to);
  await db.update(s.emailCodes).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(s.emailCodes.email, to));
  assert.equal(await takeEmailCode(to, code), false);
});

test("only a few codes an hour go to one email, or out to one address", async () => {
  const to = email();
  for (let i = 0; i < CODES_PER_EMAIL; i++) {
    assert.equal((await send(to)).result, "sent");
    await age(to);
  }
  assert.equal((await send(to)).result, "too many");

  const address = randomUUID();
  for (let i = 0; i < CODES_PER_ADDRESS; i++) assert.equal((await send(email(), address)).result, "sent");
  assert.equal((await send(email(), address)).result, "too many");
});
