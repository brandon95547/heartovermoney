// One screen's data for the iPhone and iPad app (docs/adr/0002-app-api.md).
import type { NextRequest } from "next/server";
import { answer, refuse } from "@/lib/app-api/answer";
import { SignInNeeded, type Screen } from "@/lib/app-api/screen";
import { screens } from "@/lib/app-api/screens";
import { APP_HEADER } from "@/lib/app-api/wire";


export async function GET(request: NextRequest, { params }: RouteContext<"/api/app/screens/[name]">) {
  const { name } = await params;
  if (!request.headers.has(APP_HEADER) || !Object.hasOwn(screens, name)) return refuse(404, "Not found.");
  const { input, load } = screens[name as keyof typeof screens] as Screen<unknown, unknown>;
  const asked = input.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!asked.success) return refuse(400, "That address isn't right.");
  try {
    const data = await load(asked.data);
    return data === null ? refuse(404, "Not found.") : answer(data);
  } catch (e) {
    if (e instanceof SignInNeeded) return refuse(401, "Please sign in.");
    throw e;
  }
}
