import { MARK } from "@/lib/logo-mark";

// The heart-over-dollar mark, from the client's logo file (Heart_Over_Money_Logo.svg).
// `reversed` draws it white for dark backgrounds.
export function Logo({ size = 40, reversed = false, className = "" }: { size?: number; reversed?: boolean; className?: string }) {
  return (
    <svg width={size * 370 / 830} height={size} viewBox="60 55 370 830" role="img" aria-label="Heart Over Money" className={className}>
      <path fill={reversed ? "#fff" : "#111"} fillRule="evenodd" d={MARK} />
    </svg>
  );
}
