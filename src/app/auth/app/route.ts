// From the app to a page of the website (paying, joining), already signed in: the app asks for a
// one-time code (api/app) and opens this with it.
import type { NextRequest } from "next/server";
import { safeNext } from "@/lib/next-path";
import { createSession } from "@/lib/session";
import { takeSignInCode } from "@/lib/sign-in-code";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const to = safeNext(searchParams.get("to"));
  const userId = await takeSignInCode(searchParams.get("code") ?? "");
  if (userId) await createSession(userId);
  return new Response(null, { status: 303, headers: { Location: userId ? to : `/signin?next=${encodeURIComponent(to)}`, "Referrer-Policy": "no-referrer" } });
}
