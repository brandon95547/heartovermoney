// "Continue with Apple": off to Apple, remembering where to come back to. Apple posts the answer
// from its own site, which a "lax" cookie doesn't travel with, so this one is SameSite=None.
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { APPLE_COOKIE, appleConfigured, appleStart } from "@/lib/apple";
import { safeNext } from "@/lib/next-path";

export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (!appleConfigured()) return new Response(null, { status: 303, headers: { Location: `/signin?error=apple&next=${encodeURIComponent(next)}` } });
  const { url, state, nonce } = appleStart();
  (await cookies()).set(APPLE_COOKIE, JSON.stringify({ state, nonce, next }), { httpOnly: true, secure: true, sameSite: "none", path: "/auth/apple", maxAge: 600 });
  return new Response(null, { status: 303, headers: { Location: url } });
}
