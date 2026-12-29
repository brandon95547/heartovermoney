// Two checks made before a request reaches its route. A removed or deleted upload is refused at
// the image optimizer, which would otherwise go on serving its own copy.
//
// And a missing item's page gets a real 404 status. The pages stream: their header is sent, with
// a 200, before the item is looked up, so by the time notFound() runs the status can't change.
import { NextResponse, type NextRequest } from "next/server";
import { itemExists } from "@/lib/item-exists";
import { isWithdrawn } from "@/lib/media";

export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === "/_next/image") return optimizedPicture(req);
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

async function optimizedPicture(req: NextRequest) {
  try {
    if (await isWithdrawn(req.nextUrl.searchParams.get("url") ?? "")) {
      return new NextResponse("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
    }
  } catch (e) {
    console.error("Could not check the picture, so it is not sent.", e);
    return new NextResponse("Not available", { status: 503, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.next();
}

// No route has this address, so Next answers with app/not-found.tsx and a 404.
const notFound = (req: NextRequest) => NextResponse.rewrite(new URL("/not-found", req.url));

export const config = {
  matcher: [
    "/_next/image",
    "/art/:key", "/artists/:key", "/cities/:key", "/films/:key", "/giveaways/:key",
    "/certificates/:key", "/auctions/:key", "/events/:key/:rest*",
  ],
};
