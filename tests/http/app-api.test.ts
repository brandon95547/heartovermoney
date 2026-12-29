// The app's API over HTTP, against a running, seeded website (npm run test:http). Signed out,
// as another person and as each role; and that what an action does with cookies reaches the app.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { APP_HEADER, GUEST_CART_HEADER, decode, type ActionReply } from "@/lib/app-api/wire";

const BASE = process.env.HTTP_TEST_URL ?? "http://localhost:3110";
type Who = { token?: string; cart?: string };

const headers = (who: Who) => ({
  [APP_HEADER]: "1", ...(who.token ? { Authorization: `Bearer ${who.token}` } : {}), ...(who.cart ? { [GUEST_CART_HEADER]: who.cart } : {}),
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers of every shape
type Any = any;
async function get(path: string, who: Who = {}): Promise<{ status: number; data: Any }> {
  const res = await fetch(`${BASE}/api/app/screens/${path}`, { headers: headers(who) });
  return { status: res.status, data: decode(await res.text()) };
}
async function act(name: string, sent: object, who: Who = {}): Promise<{ status: number } & ActionReply<Any>> {
  const res = await fetch(`${BASE}/api/app/actions/${name}`, { method: "POST", headers: { ...headers(who), "Content-Type": "application/json" }, body: JSON.stringify(sent) });
  return { status: res.status, ...(decode(await res.text()) as object) };
}
const signIn = async (name: string): Promise<Who> => {
  const { token } = await act("signIn", { form: { email: name, password: "heart-over-money" } });
  assert.ok(token, `${name} signs in`);
  return { token };
};

const PUBLIC = ["home", "cities", "cart", "auctions", "films", "about", "mission", "membership", "me", "searchProducts?q=a", "searchPosts?q=a"];
const PRIVATE = ["profile", "passes", "vault", "blocked", "chat", "conversation?username=dolly", "order?id=00000000-0000-0000-0000-000000000000"];

test("only the app is answered, and only for names that exist", async () => {
  assert.equal((await fetch(`${BASE}/api/app/screens/home`)).status, 404);
  assert.equal((await fetch(`${BASE}/api/app/actions/signOut`, { method: "POST", body: '{"args":[]}' })).status, 404);
  for (const name of ["constructor", "__proto__", "nothing"]) {
    assert.equal((await get(name)).status, 404);
    assert.equal((await act(name, { args: [] })).status, 404);
  }
  for (const name of ["restorePhoto", "checkInCard", "checkInTicket", "pay", "join"]) assert.equal((await act(name, { form: {} })).status, 404, name);
});

test("screens: open ones answer signed out, a person's own ask to sign in", async () => {
  for (const p of PUBLIC) assert.equal((await get(p)).status, 200, p);
  for (const p of PRIVATE) assert.equal((await get(p)).status, 401, p);
  assert.equal((await get("art?slug=no-such-piece")).status, 404);
  assert.equal((await get("art")).status, 400);
  const bad = await get("profile", { token: "not-a-token" });
  assert.equal(bad.status, 401);
});

test("signing in: a wrong password is told, a right one gives a token that works and outlives nothing", async () => {
  const wrong = await act("signIn", { form: { email: "member@heartovermoney.test", password: "wrong" } });
  assert.ok(wrong.result?.error && !wrong.token);
  const me = await signIn("member@heartovermoney.test");
  const { data } = await get("me", me);
  assert.equal(data.user.email, "member@heartovermoney.test");
  assert.equal((await get("profile", me)).status, 200);
  assert.equal((await act("signOut", { args: [] }, me)).status, 200);
});

test("the guest cart travels in the reply, and is emptied by signing in", async () => {
  const slug = (await get("home")).data.works.find((w: Any) => w.left !== 0).slug;
  const added = await act("addToCart", { form: { slug } });
  assert.ok(added.cart, JSON.stringify(added));
  const { data } = await get("cart", { cart: added.cart });
  assert.equal(data.length, 1);
  assert.equal((await get("me", { cart: added.cart })).data.cartCount, 1);
  const inside = await act("signIn", { form: { email: "bryan@example.test", password: "heart-over-money" } }, { cart: added.cart });
  assert.equal(inside.cart, "");
  const line = (await get("cart", inside)).data.find((l: Any) => l.slug === slug);
  assert.ok(line, "the piece is in the account's cart");
  assert.equal((await act("setCartQuantity", { form: { artworkId: line.artworkId, quantity: "0" } }, inside)).status, 200);
});

test("things only someone signed in may do send a visitor to sign in", async () => {
  const slug = "x";
  for (const [name, sent] of Object.entries({
    toggleLike: { args: ["00000000-0000-0000-0000-000000000000", slug] }, blockPerson: { args: ["dolly"] }, reportPerson: { args: ["dolly", "spam"] },
    sendMessage: { form: { to: "dolly", body: "hi" } }, updateProfile: { form: { displayName: "x" } }, deleteMyAccount: { form: { confirm: "delete" } },
    endMembership: { args: [] }, postPhoto: { form: { slug } }, toggleFollow: { form: { slug } },
  })) {
    const reply = await act(name, sent);
    assert.ok(reply.goto?.startsWith("/signin") || reply.result?.error, `${name}: ${JSON.stringify(reply)}`);
  }
  // A phone with nobody signed in is quietly left out.
  assert.deepEqual(await act("addPhone", { args: ["ExponentPushToken[x]"] }), { status: 200 });
  assert.equal((await act("toggleLike", { form: {} })).status, 400);
  assert.equal((await act("toggleLike", { args: [1] })).status, 400);
});

test("nobody's email or id of owner leaks through what everyone can see", async () => {
  const slug = (await get("register", await signIn("member@heartovermoney.test"))).data.event.slug;
  for (const p of ["home", "auctions", "about", `event?slug=${slug}`, `photos?slug=${slug}`, `scoreboard?slug=${slug}`, "searchPosts?q=a"]) {
    const { status, data } = await get(p);
    assert.equal(status, 200, p);
    assert.doesNotMatch(JSON.stringify(data), /@[a-z.]+\.test|passwordHash|ownerId/, p);
  }
});

test("another person's order can't be read", async () => {
  const [a, b] = [await signIn("vip@heartovermoney.test"), await signIn("member@heartovermoney.test")];
  const order = (await get("profile", a)).data.orders[0];
  if (!order) return;
  assert.equal((await get(`order?id=${order.id}`, a)).status, 200);
  assert.equal((await get(`order?id=${order.id}`, b)).status, 404);
});

test("the website opens signed in from the app, once", async () => {
  const me = await signIn("member@heartovermoney.test");
  const { result } = await act("openWebsite", { args: ["/membership"] }, me);
  const at = BASE + new URL(result.url).pathname + new URL(result.url).search;
  const first = await fetch(at, { redirect: "manual" });
  assert.equal(first.headers.get("location"), "/membership");
  const cookie = first.headers.getSetCookie().find((c) => c.startsWith("hom_session="))!.split(";")[0];
  assert.match((await fetch(at, { redirect: "manual" })).headers.get("location")!, /^\/signin/);
  // Google's way back: only to the app's own address, and only with the secret it began from.
  const secret = "s".repeat(43), check = createHash("sha256").update(secret).digest("hex");
  const back = (to: string) => fetch(`${BASE}/auth/app/return?to=${encodeURIComponent(to)}&check=${check}`, { redirect: "manual", headers: { cookie } });
  assert.equal((await back("https://evil.example/")).headers.get("location"), "/signin");
  const code = async () => new URL((await back("heartovermoney://signin")).headers.get("location")!).searchParams.get("code");
  assert.ok((await act("exchangeCode", { args: [{ code: await code(), secret: "wrong" }] })).result.error);
  assert.ok((await act("exchangeCode", { args: [{ code: await code(), secret }] })).token);
  assert.equal((await act("openWebsite", { args: ["https://evil.example/"] }, me)).result.url.includes("evil"), false);
});

test("search: filters work without words, and % is plain text", async () => {
  const find = async (query: string) => (await get(`searchProducts?${query}`)).data;
  const merch = await find("q=&type=merch");
  assert.ok(merch.artworks.length && merch.artworks.every((a: Any) => a.kind === "merch"));
  assert.deepEqual([merch.lots, merch.cities, merch.artists], [[], [], []]);
  const available = await find("q=&available=1");
  assert.ok(available.artworks.length);
  for (const query of ["q=", "q=%25"]) assert.deepEqual(await find(query), { artworks: [], lots: [], cities: [], artists: [] }, query);
});

test("a guest gets no account or sign-in until the emailed code is typed", async () => {
  const email = `guest-${Date.now()}@example.test`;
  // Some pieces are for VIPs, whom checkout says so before it asks for a code.
  let cart: string | undefined;
  let asked: Any;
  for (const w of (await get("home")).data.works.filter((w: Any) => w.left !== 0)) {
    cart = (await act("addToCart", { form: { slug: w.slug } })).cart;
    asked = await act("checkout", { form: { email, fulfillment: "pickup" } }, { cart });
    if (asked.result?.confirm) break;
  }
  assert.equal(asked?.result?.confirm, email, JSON.stringify(asked));
  assert.ok(!asked.token && !asked.goto);
  const guessed = await act("checkout", { form: { email, fulfillment: "pickup", sentTo: email, code: "x" } }, { cart });
  assert.ok(guessed.result?.error && !guessed.token && !guessed.goto, JSON.stringify(guessed));
});
