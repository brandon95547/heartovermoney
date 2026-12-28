// The website's own resized pictures: a screen asks for the width it draws at, never the
// original. The widths are the ones next/image makes.
import { PixelRatio } from "react-native";
import { siteUrl } from "~/lib/config";

const WIDTHS = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];

export function pictureUrl(src: string, width: number): string {
  // The optimizer only takes raster pictures from the website itself.
  if (src.endsWith(".svg") || !src.startsWith("/")) return siteUrl(src);
  const needed = width * PixelRatio.get();
  const w = WIDTHS.find((x) => x >= needed) ?? WIDTHS[WIDTHS.length - 1];
  return siteUrl(`/_next/image?url=${encodeURIComponent(src)}&w=${w}&q=75`);
}
