// An item's picture for link previews (see lib/share.ts). Message and mail apps don't all show
// WebP, and none show SVG, so it is sent as a JPEG no larger than 1200 px, the whole picture.
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { SHARED_PICTURES } from "@/lib/share";
import { uploadPath } from "@/lib/uploads";

// A picture is an upload (/media/<name>) or a file the site ships with, under public/.
const fileOf = (src: string) =>
  src.startsWith("/media/") ? uploadPath(path.basename(src)) : path.join(/* turbopackIgnore: true */ process.cwd(), "public", path.normalize(src));

export async function GET(_: Request, ctx: RouteContext<"/share/[kind]/[key]">) {
  const { kind, key } = await ctx.params;
  if (!Object.hasOwn(SHARED_PICTURES, kind)) return new Response("Not found", { status: 404 });
  const src = await SHARED_PICTURES[kind as keyof typeof SHARED_PICTURES](key);
  if (!src?.startsWith("/")) return new Response("Not found", { status: 404 });
  try {
    const jpeg = await sharp(await fs.readFile(fileOf(src)))
      .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#fff" })
      .jpeg({ quality: 80 })
      .toBuffer();
    return new Response(new Uint8Array(jpeg), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" },
    });
  } catch (e) {
    console.error(`No share picture for ${kind}/${key}`, e);
    return new Response("Not found", { status: 404 });
  }
}
