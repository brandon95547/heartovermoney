// Serves posted photos and admin pictures from the upload folder. A photo that was removed goes
// only to an admin (who can restore it).
import fs from "node:fs/promises";
import { getUser } from "@/lib/dal";
import { UPLOAD_NAME, uploadKind } from "@/lib/media";
import { uploadPath } from "@/lib/uploads";

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

// A posted photo can be removed at any time, so it is asked for again each time.
const CACHE = { photo: "public, max-age=0, must-revalidate", removed: "private, no-store", other: "public, max-age=31536000, immutable" };

const notFound = () => new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });

export async function GET(_: Request, ctx: RouteContext<"/media/[name]">) {
  const { name } = await ctx.params;
  const m = UPLOAD_NAME.exec(name);
  if (!m) return notFound();
  const kind = await uploadKind(name);
  if (kind === "removed" && (await getUser())?.role !== "admin") return notFound();
  try {
    const bytes = await fs.readFile(uploadPath(name));
    return new Response(bytes, { headers: { "Content-Type": TYPES[m[1]], "Cache-Control": CACHE[kind] } });
  } catch {
    return notFound();
  }
}
