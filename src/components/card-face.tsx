// A collector card's face: its picture once the design is added, else the stand-in mark (with
// the corner marks on the larger cards of the card process).
import { ArtImage } from "@/components/art-image";
import type { CardType } from "@/lib/cards";

export function CardFace({ type, corners = false, sizes = "64px", className = "bg-ink text-white" }: {
  type: Pick<CardType, "name" | "corner" | "face" | "image">;
  corners?: boolean;
  sizes?: string;
  className?: string;
}) {
  return (
    <span className={`relative flex aspect-[5/7] w-full flex-col items-center justify-center overflow-hidden rounded-md ${className}`} aria-hidden>
      {type.image ? <ArtImage src={type.image} alt="" sizes={sizes} /> : (
        <>
          {corners && <span className="absolute left-2 top-2 text-[9px] font-bold [writing-mode:vertical-rl]">{type.corner}</span>}
          <span className={corners ? "text-4xl" : "text-2xl"}>{type.face}</span>
          {corners && <span className="absolute bottom-2 right-2 rotate-180 text-[9px] font-bold [writing-mode:vertical-rl]">{type.corner}</span>}
        </>
      )}
    </span>
  );
}
