// The one place that talks to Square. Every call has a time limit, and is tried again when Square
// didn't answer, but only where a repeat can't act twice (an idempotency key, or an action that
// is the same done once or twice). Server-only.
import "server-only";
import { squareConfig } from "@/lib/payments/config";

const VERSION = "2026-11-18";
const TIMEOUT_MS = 15_000;
const TRIES = 3;

type ErrorBody = { category?: string; code?: string; detail?: string };

export class SquareError extends Error {
  // The card was refused, rather than something being wrong with the request or with Square.
  readonly declined: boolean;
  // No answer came, so what Square did isn't known.
  readonly unknown: boolean;
  constructor(readonly status: number, readonly errors: ErrorBody[], what: string) {
    super(`Square ${what}: ${status || "no answer"} ${errors.map((e) => `${e.code}${e.detail ? ` (${e.detail})` : ""}`).join(", ")}`);
    this.declined = status === 402 || errors.some((e) => e.category === "PAYMENT_METHOD_ERROR" || e.code === "INVALID_CARD_DATA");
    this.unknown = status === 0 || status >= 500;
  }
}

async function call<T>(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: object, { repeatable = true } = {}): Promise<T> {
  const config = squareConfig();
  if (!config) throw new Error("Square isn't set up");
  const what = `${method} ${path.split("?")[0]}`;
  for (let attempt = 1; ; attempt++) {
    let error: SquareError;
    try {
      const res = await fetch(`${config.api}/v2${path}`, {
        method, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { Authorization: `Bearer ${config.token}`, "Square-Version": VERSION, "Content-Type": "application/json" },
        body: body && JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) return data as T;
      error = new SquareError(res.status, data.errors ?? [], what);
    } catch (err) {
      error = new SquareError(0, [{ code: (err as Error).name }], what);
    }
    const again = error.unknown || error.status === 429;
    if (!again || !repeatable || attempt === TRIES) throw error;
    await new Promise((r) => setTimeout(r, 300 * attempt));
  }
}

const usd = (cents: number) => ({ amount: cents, currency: "USD" });

type SquareCard = { id: string; card_brand?: string; last_4?: string };
// "VISA" and "1111" -> "Visa ending 1111"
const cardLabel = (c: SquareCard | undefined) =>
  c?.last_4 ? `${(c.card_brand ?? "Card").toLowerCase().replace(/_/g, " ").replace(/^\w/, (l) => l.toUpperCase())} ending ${c.last_4}` : null;

// --- Payments ---

type SquarePayment = {
  id: string; status: "APPROVED" | "PENDING" | "COMPLETED" | "CANCELED" | "FAILED"; receipt_url?: string;
  amount_money: { amount: number }; card_details?: { card?: SquareCard };
};
export type Payment = { id: string; status: SquarePayment["status"]; cents: number; cardLabel: string | null; receiptUrl: string | null };
const payment = (p: SquarePayment): Payment =>
  ({ id: p.id, status: p.status, cents: p.amount_money.amount, cardLabel: cardLabel(p.card_details?.card), receiptUrl: p.receipt_url ?? null });

// Holds the amount on the card without taking it. A hold nobody completes is let go by Square
// after a day, so a crash halfway never leaves someone charged.
export async function holdPayment(p: { key: string; token: string; cents: number; orderId: string; email: string; note: string }) {
  const r = await call<{ payment: SquarePayment }>("POST", "/payments", {
    idempotency_key: p.key, source_id: p.token, amount_money: usd(p.cents), autocomplete: false, delay_duration: "PT24H", delay_action: "CANCEL",
    location_id: squareConfig()?.locationId, reference_id: p.orderId, buyer_email_address: p.email, note: p.note.slice(0, 500),
  });
  return payment(r.payment);
}

export const getPayment = async (id: string) => payment((await call<{ payment: SquarePayment }>("GET", `/payments/${id}`)).payment);

export const capturePayment = async (id: string) => payment((await call<{ payment: SquarePayment }>("POST", `/payments/${id}/complete`, {})).payment);

export const releasePayment = (id: string) => call("POST", `/payments/${id}/cancel`, {});

// For a hold whose answer never came: it works whether or not the hold was made.
export const releaseByKey = (key: string) => call("POST", "/payments/cancel", { idempotency_key: key });

export const refundPayment = (p: { key: string; paymentId: string; cents: number; reason: string }) =>
  call("POST", "/refunds", { idempotency_key: p.key, payment_id: p.paymentId, amount_money: usd(p.cents), reason: p.reason.slice(0, 192) });

// --- Cards kept for memberships ---

export async function createCustomer(p: { key: string; userId: string; email: string; name: string }) {
  const r = await call<{ customer: { id: string } }>("POST", "/customers", {
    idempotency_key: p.key, email_address: p.email, given_name: p.name.slice(0, 300), reference_id: p.userId,
  });
  return r.customer.id;
}

export async function saveCard(p: { key: string; token: string; customerId: string }) {
  const r = await call<{ card: SquareCard }>("POST", "/cards", { idempotency_key: p.key, source_id: p.token, card: { customer_id: p.customerId } });
  return { id: r.card.id, label: cardLabel(r.card) };
}

export const removeCard = (id: string) => call("POST", `/cards/${id}/disable`, {});

// --- Subscriptions ---

type SquareSubscription = {
  id: string; status: "PENDING" | "ACTIVE" | "PAUSED" | "CANCELED" | "DEACTIVATED" | "COMPLETED"; plan_variation_id: string;
  charged_through_date?: string; canceled_date?: string | null; invoice_ids?: string[];
  actions?: { id: string; type: string; new_plan_variation_id?: string }[];
};
export type Subscription = SquareSubscription;

type One = { subscription: SquareSubscription };

export const createSubscription = async (p: { key: string; plan: string; customerId: string; cardId: string }) =>
  (await call<One>("POST", "/subscriptions", {
    idempotency_key: p.key, location_id: squareConfig()?.locationId, plan_variation_id: p.plan, customer_id: p.customerId, card_id: p.cardId,
  })).subscription;

export const getSubscription = async (id: string) => (await call<One>("GET", `/subscriptions/${id}?include=actions`)).subscription;

export const setSubscriptionCard = (id: string, cardId: string) => call("PUT", `/subscriptions/${id}`, { subscription: { card_id: cardId } });

// The new plan starts at the next renewal.
export const swapPlan = (id: string, plan: string) => call("POST", `/subscriptions/${id}/swap-plan`, { new_plan_variation_id: plan }, { repeatable: false });

export const deleteAction = (id: string, actionId: string) => call("DELETE", `/subscriptions/${id}/actions/${actionId}`, undefined, { repeatable: false });

// Ends at the close of the month already paid for.
export const cancelSubscription = (id: string) => call("POST", `/subscriptions/${id}/cancel`, {}, { repeatable: false });

export const keepSubscription = (id: string) => call("PUT", `/subscriptions/${id}`, { subscription: { canceled_date: null } });

// --- Invoices: what a subscription charges each month ---

type SquareInvoice = {
  id: string; version: number; status: string; order_id: string; public_url?: string;
  payment_requests?: { computed_amount_money?: { amount: number } }[];
};
export type Invoice = { id: string; version: number; status: string; orderId: string; url: string | null; cents: number };

export async function getInvoice(id: string): Promise<Invoice> {
  const { invoice: i } = await call<{ invoice: SquareInvoice }>("GET", `/invoices/${id}`);
  return {
    id: i.id, version: i.version, status: i.status, orderId: i.order_id, url: i.public_url ?? null,
    cents: (i.payment_requests ?? []).reduce((t, r) => t + (r.computed_amount_money?.amount ?? 0), 0),
  };
}

export const cancelInvoice = (i: Invoice) => call("POST", `/invoices/${i.id}/cancel`, { version: i.version }, { repeatable: false });

export async function paymentOfOrder(orderId: string): Promise<Payment | null> {
  const r = await call<{ order: { tenders?: { payment_id?: string }[] } }>("GET", `/orders/${orderId}`);
  const id = r.order.tenders?.find((t) => t.payment_id)?.payment_id;
  return id ? getPayment(id) : null;
}

// A customer's subscriptions, for finding one whose creation was never answered.
export async function findSubscriptions(customerId: string) {
  const r = await call<{ subscriptions?: SquareSubscription[] }>("POST", "/subscriptions/search", { query: { filter: { customer_ids: [customerId] } } });
  return r.subscriptions ?? [];
}
