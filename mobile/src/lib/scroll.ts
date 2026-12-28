// Tapping the bottom icon of the page already open takes it back to its top. Each page hands
// over its scroll view while it is the one in front.
import { useFocusEffect } from "expo-router";
import { useCallback, useRef } from "react";
import type { ScrollViewInstance } from "react-native";

let front: { current: ScrollViewInstance | null } | null = null;

export function useTopScroll() {
  const ref = useRef<ScrollViewInstance>(null);
  useFocusEffect(useCallback(() => {
    front = ref;
    return () => { if (front === ref) front = null; };
  }, []));
  return ref;
}

export const scrollToTop = () => front?.current?.scrollTo({ y: 0, animated: true });

/** For a part that opens at the bottom of a page, so it isn't left below the edge. */
export const scrollToEnd = () => front?.current?.scrollToEnd({ animated: true });
