// Closes what lies over the screen (a sheet, the menu) when another screen comes up under it, such
// as from a notification's tap.
import { usePathname } from "expo-router";
import { useEffect, useEffectEvent, useRef } from "react";

export function useCloseOnMove(open: boolean, onClose: () => void): void {
  const path = usePathname();
  const last = useRef(path);
  const moved = useEffectEvent(() => {
    if (open && last.current !== path) onClose();
    last.current = path;
  });
  useEffect(() => moved(), [path]);
}
