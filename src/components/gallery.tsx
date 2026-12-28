"use client";

// Swipeable photos, as on the art and auction screens, with arrows, dots and "2 of 4" for
// anyone who can't swipe or can't see the photo change.
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ArtImage } from "@/components/art-image";

// Past this many photos the dots say nothing the count doesn't.
const MAX_DOTS = 6;

export function Gallery({ images, alt, frame = "aspect-square", sizes, whole = false }: {
  images: string[]; alt: string;
  // The box's shape, and the width a picture is drawn at in it when that isn't the page's.
  frame?: string; sizes?: string;
  // Show all of each picture, never cropped, in a box of another shape.
  whole?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const many = images.length > 1;
  const show = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth });
  // A key press scrolls a strip too little to leave the photo it snaps to, so move a whole one.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step || !many) return;
    e.preventDefault();
    show(index + step);
  };
  return (
    <div className="relative" {...(many && { role: "group", "aria-roledescription": "carousel", "aria-label": `Photos of ${alt}` })}>
      <div ref={strip} tabIndex={many ? 0 : undefined} onKeyDown={onKeyDown} {...(many && { role: "group", "aria-label": "Photos, scroll sideways" })}
        className="flex snap-x snap-mandatory overflow-x-auto outline-none [scrollbar-width:none] focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-ink motion-safe:scroll-smooth"
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {images.map((src, i) => (
          <div key={src} className={`relative w-full shrink-0 snap-center ${frame} bg-mist`}
            {...(many && { role: "group", "aria-roledescription": "slide", "aria-label": `${i + 1} of ${images.length}` })}>
            <ArtImage src={src} alt={alt} sizes={sizes} className={whole ? "object-contain" : ""} priority={i === 0} />
          </div>
        ))}
      </div>
      {many && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
          <div className="pointer-events-auto flex items-center rounded-full bg-ink/80 text-white">
            <Arrow label="Previous photo" disabled={index === 0} onClick={() => show(index - 1)}><ChevronLeft className="size-5" /></Arrow>
            {images.length <= MAX_DOTS && images.map((src, i) => (
              <button key={src} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === index} onClick={() => show(i)}
                className="flex size-6 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white">
                <span className={`size-2 rounded-full border border-white ${i === index ? "bg-white" : ""}`} />
              </button>
            ))}
            <span aria-live="polite" className="px-2 text-xs font-semibold tabular-nums">{index + 1} of {images.length}</span>
            <Arrow label="Next photo" disabled={index === images.length - 1} onClick={() => show(index + 1)}><ChevronRight className="size-5" /></Arrow>
          </div>
        </div>
      )}
    </div>
  );
}

// aria-disabled, not disabled: reaching the last photo must not throw the keyboard's focus away.
function Arrow({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} aria-disabled={disabled} onClick={disabled ? undefined : onClick}
      className="flex size-8 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-white aria-disabled:cursor-not-allowed aria-disabled:opacity-40 pointer-coarse:size-11">
      {children}
    </button>
  );
}
