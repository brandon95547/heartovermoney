// Back from Apple: check it is the same visitor who left, then sign in to their account or make
// one. Apple gives the name only the first time.
import { cookies } from "next/headers";
import { after, type NextRequest } from "next/server";
import { APPLE_COOKIE, applePerson } from "@/lib/apple";
import { keepAppleLink } from "@/lib/apple-links";
import { safeNext } from "@/lib/next-path";
import { accountFor } from "@/lib/outside-account";
import { createSession } from "@/lib/session";

const go = (location: string) => new Response(null, { status: 303, headers: { Location: location } });
const read = (json: unknown) => { try { return JSON.parse(String(json ?? "{}")); } catch { return {}; } };

export async function POST(request: NextRequest) {
  const jar = await cookies();
  const kept: { state?: string; nonce?: string; next?: string } = read(jar.get(APPLE_COOKIE)?.value);
  jar.set(APPLE_COOKIE, "", { secure: true, sameSite: "none", path: "/auth/apple", maxAge: 0 });
  const next = safeNext(kept.next);
  const failed = go(`/signin?error=apple&next=${encodeURIComponent(next)}`);

  const form = await request.formData().catch(() => null);
  if (!form || !kept.state || !kept.nonce || form.get("state") !== kept.state) return failed;
  const person = await applePerson(String(form.get("id_token") ?? ""), "website", kept.nonce);
  if (!person) return failed;
  const { firstName = "", lastName = "" } = read(form.get("user"))?.name ?? {};
  const userId = await accountFor({ ...person, name: `${firstName} ${lastName}`.trim().slice(0, 60) });
  await createSession(userId);
  const code = form.get("code");
  if (typeof code === "string" && code) after(() => keepAppleLink(userId, code, "website"));
  return go(next);
}
