// Runs one of the website's Server Actions for the app, so buying, posting and signing in have
// one home. An action ends by redirecting, and signs in or fills the cart through cookies; the
// app has neither pages to redirect nor cookies, so both come back in the reply.
import "server-only";
import { cookies } from "next/headers";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import type { ActionReply } from "@/lib/app-api/wire";
import { GUEST_CART_COOKIE } from "@/lib/guest-cart";
import { SESSION_COOKIE } from "@/lib/session";

export async function runAction<R>(run: () => Promise<R>): Promise<ActionReply<R>> {
  const jar = await cookies();
  const read = () => ({ token: jar.get(SESSION_COOKIE)?.value, cart: jar.get(GUEST_CART_COOKIE)?.value });
  const before = read();
  const reply: ActionReply<R> = {};
  try {
    reply.result = await run();
  } catch (e) {
    if (!isRedirectError(e)) throw e;
    reply.goto = getURLFromRedirectError(e) ?? "/";
  }
  const after = read();
  if (after.token !== before.token) reply.token = after.token ?? "";
  if (after.cart !== before.cart) reply.cart = after.cart ?? "";
  return reply;
}
