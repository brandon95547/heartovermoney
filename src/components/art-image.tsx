import Image from "next/image";

// A picture that fills its (aspect-ratio) box. SVG placeholders skip the image optimizer,
// which only handles raster images; real photos go through it. `priority` is for the first
// screen's main picture: it is preloaded, and fetched ahead of the scripts. A removed photo must be
// `unoptimized`: only the admin's own browser may fetch it, not the optimizer.
export function ArtImage({ src, alt, sizes = "(max-width: 768px) 100vw, 672px", priority = false, unoptimized = false, className = "" }: {
  src: string; alt: string; sizes?: string; priority?: boolean; unoptimized?: boolean; className?: string;
}) {
  return (
    <Image src={src} alt={alt} fill sizes={sizes} preload={priority} fetchPriority={priority ? "high" : undefined} unoptimized={unoptimized || src.endsWith(".svg")}
      className={className.includes("object-contain") ? className : `object-cover ${className}`} />
  );
}
