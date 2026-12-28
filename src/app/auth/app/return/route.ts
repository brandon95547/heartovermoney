// Back to the app after signing in with Google, which runs on the website: hands the app a
// one-time code, only ever to the app's own address. The app started this with a secret of its
// own (`check`), and must show it again to use the code.
import type { NextRequest } from "next/server";
import { getUser } from "@/lib/dal";
import { isAppAddress, newSignInCode } from "@/lib/sign-in-code";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const to = searchParams.get("to") ?? "", check = searchParams.get("check") ?? "";
  const user = await getUser();
  if (!user || !isAppAddress(to) || !/^[0-9a-f]{64}$/.test(check)) return new Response(null, { status: 303, headers: { Location: "/signin" } });
  const back = `${to}${to.includes("?") ? "&" : "?"}code=${await newSignInCode(user.id, check)}`;
  return new Response(null, { status: 303, headers: { Location: back, "Referrer-Policy": "no-referrer" } });
}
