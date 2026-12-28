// Back from Google: check it is the same visitor who left, then sign in to the account with
// that email, or create one. Locations stay
// relative, so the address the app sees behind the proxy never leaks into a redirect.
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { GOOGLE_COOKIE, googleFinish } from "@/lib/google";
import { safeNext } from "@/lib/next-path";
import { accountFor } from "@/lib/outside-account";
import { createSession } from "@/lib/session";

const go = (location: string) => new Response(null, { status: 303, headers: { Location: location } });

export async function GET(request: NextRequest) {
  const jar = await cookies();
  const saved = jar.get(GOOGLE_COOKIE)?.value;
  jar.delete({ name: GOOGLE_COOKIE, path: "/auth/google" });
  let kept: { state?: string; verifier?: string; next?: string } = {};
  try { kept = saved ? JSON.parse(saved) : {}; } catch {}
  const next = safeNext(kept.next);
  const failed = go(`/signin?error=google&next=${encodeURIComponent(next)}`);

  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  if (!code || !kept.state || !kept.verifier || params.get("state") !== kept.state) return failed;
  const person = await googleFinish(code, kept.verifier).catch(() => null);
  if (!person) return failed;

  await createSession(await accountFor(person));
  return go(next);
}
