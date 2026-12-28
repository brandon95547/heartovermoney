// A stand-in for Square behind `fetch`, so the tests run without keys or a network. It keeps
// payments, cards, subscriptions and invoices in memory and answers as the sandbox did.
type Body = Record<string, never> & { [k: string]: unknown };
type Reply = { status?: number; body?: unknown };

process.env.SQUARE_ENV = "sandbox";
process.env.SQUARE_APP_ID = "app";
process.env.SQUARE_ACCESS_TOKEN = "token";
process.env.SQUARE_LOCATION_ID = "loc";
for (const t of ["SUPPORTER", "MISSION_PARTNER", "SEVEN_HUNDRED_CLUB", "MISSION_SPONSOR"]) process.env[`SQUARE_PLAN_${t}`] = `plan-${t.toLowerCase()}`;
const PRICE: Record<string, number> = { "plan-supporter": 1000, "plan-mission_partner": 2500, "plan-seven_hundred_club": 7700, "plan-mission_sponsor": 10000 };

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

export type FakePayment = { id: string; status: string; amount_money: { amount: number }; card_details: object; receipt_url?: string; key?: string };
export type FakeSub = { id: string; status: string; customer_id: string; plan_variation_id: string; card_id: string; charged_through_date: string; canceled_date: string | null; invoice_ids: string[]; actions: { id: string; type: string; new_plan_variation_id?: string }[] };
export type FakeInvoice = { id: string; version: number; status: string; order_id: string; public_url: string; payment_requests: object[] };

export const square = {
  payments: new Map<string, FakePayment>(), subs: new Map<string, FakeSub>(), invoices: new Map<string, FakeInvoice>(),
  cards: new Map<string, string>(), tenders: new Map<string, string>(), refunds: new Map<string, { payment_id: string; amount: number }>(),
  calls: [] as string[],
  // Answers given instead of the real one, for a path that starts this way. `after` does the work first.
  fail: null as null | { match: RegExp; reply: Reply | "no answer"; after?: boolean; times: number },
  // What happens to a card's first charge: paid, or left unpaid.
  onHold: null as null | (() => Promise<void>),
};
let n = 0;
const id = (kind: string) => `${kind}-${process.pid}-${++n}`;
const DECLINED: Reply = { status: 402, body: { errors: [{ category: "PAYMENT_METHOD_ERROR", code: "CARD_DECLINED" }] } };
const card_details = { card: { card_brand: "VISA", last_4: "1111" } };

export function addInvoice(sub: FakeSub, paid: boolean) {
  const invoice: FakeInvoice = {
    id: id("inv"), version: 1, status: paid ? "PAID" : "UNPAID", order_id: id("order"), public_url: "https://square.test/pay",
    payment_requests: [{ computed_amount_money: { amount: PRICE[sub.plan_variation_id] } }],
  };
  if (paid) {
    const p: FakePayment = { id: id("pay"), status: "COMPLETED", amount_money: { amount: PRICE[sub.plan_variation_id] }, card_details };
    square.payments.set(p.id, p);
    square.tenders.set(invoice.order_id, p.id);
  }
  square.invoices.set(invoice.id, invoice);
  sub.invoice_ids.unshift(invoice.id);
  return invoice;
}

async function answer(method: string, path: string, body: Body): Promise<Reply> {
  const [, kind, key, verb, extra] = path.split("/");
  if (kind === "payments") {
    if (key === "cancel") {
      for (const p of square.payments.values()) if (p.key === body.idempotency_key) p.status = "CANCELED";
      return { body: {} };
    }
    if (!key) {
      if (body.source_id === "declined") return DECLINED;
      const payment: FakePayment = { id: id("pay"), status: "APPROVED", amount_money: body.amount_money as never, card_details, key: body.idempotency_key as string };
      square.payments.set(payment.id, payment);
      await square.onHold?.();
      return { body: { payment } };
    }
    const payment = square.payments.get(key)!;
    if (verb && payment.status !== "APPROVED") return { status: 400, body: { errors: [{ category: "INVALID_REQUEST_ERROR", code: "BAD_REQUEST" }] } };
    if (verb === "complete") Object.assign(payment, { status: "COMPLETED", receipt_url: "https://square.test/receipt" });
    if (verb === "cancel") payment.status = "CANCELED";
    return { body: { payment } };
  }
  if (kind === "refunds") {
    square.refunds.set(body.idempotency_key as string, { payment_id: body.payment_id as string, amount: (body.amount_money as { amount: number }).amount });
    return { body: {} };
  }
  if (kind === "customers") return { body: { customer: { id: id("cust") } } };
  if (kind === "cards") {
    if (key) return { body: {} };
    if (body.source_id === "declined") return DECLINED;
    const card = { id: id("card"), card_brand: "VISA", last_4: "1111" };
    square.cards.set(card.id, body.source_id as string);
    return { body: { card } };
  }
  if (kind === "orders") return { body: { order: { tenders: square.tenders.has(key) ? [{ payment_id: square.tenders.get(key) }] : [] } } };
  if (kind === "invoices") {
    const invoice = square.invoices.get(key)!;
    if (verb === "cancel") invoice.status = "CANCELED";
    return { body: { invoice } };
  }
  if (kind === "subscriptions") {
    if (key === "search") {
      const [customer] = (body.query as { filter: { customer_ids: string[] } }).filter.customer_ids;
      return { body: { subscriptions: [...square.subs.values()].filter((s) => s.customer_id === customer) } };
    }
    if (!key) {
      const sub: FakeSub = {
        id: id("sub"), status: "ACTIVE", customer_id: body.customer_id as string, plan_variation_id: body.plan_variation_id as string, card_id: body.card_id as string,
        charged_through_date: day(30), canceled_date: null, invoice_ids: [], actions: [],
      };
      square.subs.set(sub.id, sub);
      addInvoice(sub, square.cards.get(sub.card_id) !== "saves-but-declines");
      return { body: { subscription: sub } };
    }
    const sub = square.subs.get(key)!;
    if (method === "PUT") Object.assign(sub, body.subscription);
    if (verb === "cancel") sub.canceled_date = sub.charged_through_date;
    if (verb === "swap-plan") sub.actions.push({ id: id("act"), type: "SWAP_PLAN", new_plan_variation_id: body.new_plan_variation_id as string });
    if (verb === "actions") sub.actions = sub.actions.filter((a) => a.id !== extra);
    return { body: { subscription: sub } };
  }
  throw new Error(`the fake Square doesn't know ${method} ${path}`);
}

globalThis.fetch = (async (url: string, init: RequestInit) => {
  const path = new URL(url).pathname.replace("/v2", "");
  const what = `${init.method} ${path}`;
  square.calls.push(what);
  const run = () => answer(init.method!, path, init.body ? JSON.parse(String(init.body)) : {});
  const f = square.fail;
  let reply: Reply;
  if (f && f.times > 0 && f.match.test(what)) {
    f.times--;
    if (f.after) await run();
    if (f.reply === "no answer") throw new TypeError("fetch failed");
    reply = f.reply;
  } else reply = await run();
  return new Response(JSON.stringify(reply.body ?? {}), { status: reply.status ?? 200 });
}) as typeof fetch;
