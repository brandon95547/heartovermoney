// Gives a missing item's page a real 404 status. The pages stream: their header is sent, with
// a 200, before the item is looked up, so by the time notFound() runs the status can't change.
import { NextResponse, type NextRequest } from "next/server";
import { itemExists } from "@/lib/item-exists";

export async function proxy(req: NextRequest) {
  const [, section, raw] = req.nextUrl.pathname.split("/");
  let key: string;
  try {
    key = decodeURIComponent(raw);
  } catch {
    return notFound(req); // A broken % code names nothing.
  }
  try {
    if (await itemExists(section, key)) return NextResponse.next();
  } catch (e) {
    console.error("Could not check that the item exists; the page decides.", e);
    return NextResponse.next();
  }
  return notFound(req);
}

// No route has this address, so Next answers with app/not-found.tsx and a 404.
const notFound = (req: NextRequest) => NextResponse.rewrite(new URL("/not-found", req.url));

export const config = {
  matcher: [
    "/art/:key", "/artists/:key", "/cities/:key", "/films/:key", "/giveaways/:key",
    "/certificates/:key", "/auctions/:key", "/events/:key/:rest*",
  ],
};
