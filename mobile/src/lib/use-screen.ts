// A screen's data: what was last read shows at once, and is read again each time the screen
// comes back into view, when the app does, and every `every` seconds where the website refreshes
// itself (a number, or worked out from the data: null stops it).
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import type { ScreenData, ScreenInput, ScreenName } from "@/lib/app-api/screens";
import { ApiError, readScreen } from "~/lib/api";

type Entry = { data?: unknown; error?: ApiError };

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const put = (key: string, entry: Entry) => { entries.set(key, entry); listeners.forEach((l) => l()); };

// After signing in or out, everything read as the other person goes. What is on screen is read
// again, and stays up meanwhile only if it is the same for everyone.
let generation = 0;
export function forgetScreens(): void {
  generation += 1;
  entries.clear();
  listeners.forEach((l) => l());
  readers.forEach((read) => void read());
}
const readers = new Set<() => Promise<void>>();

// Reads again whatever is on screen, after something was changed.
export const refreshScreens = () => Promise.all([...readers].map((read) => read())).then(() => undefined);

export type ScreenState<T> = { data?: T; error?: ApiError; refresh: () => Promise<void>; pulling: boolean; pull: () => void };

type Every<T> = number | null | ((data: T) => number | null);

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function useScreen<N extends ScreenName>(name: N, input: ScreenInput<N>, { every, off = false }: { every?: Every<ScreenData<N>>; off?: boolean } = {}): ScreenState<ScreenData<N>> {
  const key = `${name} ${JSON.stringify(input)}`;
  const entry = useSyncExternalStore(subscribe, () => entries.get(key));
  const data = entry?.data as ScreenData<N> | undefined;
  const seconds = typeof every === "function" ? (data === undefined ? null : every(data)) : every;
  const [pulling, setPulling] = useState(false);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const turn = ++latest.current, born = generation;
    // An answer that a newer request, or another person's sign-in, has overtaken is dropped.
    const stale = () => turn !== latest.current || born !== generation;
    try {
      const data = await readScreen(name, input);
      if (!stale() && !(entries.get(key) && !entries.get(key)!.error && same(entries.get(key)!.data, data))) put(key, { data });
    } catch (e) {
      const error = e instanceof ApiError ? e : new ApiError(0, "Something went wrong. Please try again.");
      // Losing the signal keeps what is on screen; being signed out, or a page that is gone, doesn't.
      if (!stale()) put(key, { data: error.status === 401 || error.status === 404 ? undefined : entries.get(key)?.data, error });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` holds the name and the input
  }, [key]);

  useFocusEffect(useCallback(() => {
    if (off) return;
    void refresh();
    readers.add(refresh);
    const back = AppState.addEventListener("change", (s) => { if (s === "active") void refresh(); });
    const timer = seconds ? setInterval(() => { if (AppState.currentState === "active") void refresh(); }, seconds * 1000) : undefined;
    return () => { readers.delete(refresh); back.remove(); clearInterval(timer); };
  }, [refresh, seconds, off]));

  const pull = useCallback(() => { setPulling(true); void refresh().finally(() => setPulling(false)); }, [refresh]);
  return { data, error: entry?.error, refresh, pulling, pull };
}
