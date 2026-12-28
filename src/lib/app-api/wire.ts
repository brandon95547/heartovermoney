// How the app and the website write to each other. Pure, and read by both.

// The app sends this header with every request. A web page on another site can't add it without
// the browser asking first, so no other site can act with a visitor's cookie.
export const APP_HEADER = "x-hom-app";
export const GUEST_CART_HEADER = "x-guest-cart";

// JSON has no dates. A date goes as {"$date": "…"}, which nothing a person types can turn into.
export const encode = (value: unknown): string => JSON.stringify(value, function (this: Record<string, unknown>, key, v) {
  const original = this[key];
  return original instanceof Date ? { $date: original.toISOString() } : v;
});

export const decode = (text: string): unknown => JSON.parse(text, (_, v) =>
  v && typeof v === "object" && typeof v.$date === "string" ? new Date(v.$date) : v);

// What an action answers: its own result, where it leads (a page's path on the website, which the
// app's screens share), and, when it changed them, the sign-in and the cart to keep ("" = none).
export type ActionReply<R> = { result?: R; goto?: string; token?: string; cart?: string };
