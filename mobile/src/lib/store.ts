// A value outside React that components can follow.
import { useSyncExternalStore } from "react";

export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
  const get = () => value;
  return {
    get,
    set(next: T) { value = next; listeners.forEach((l) => l()); },
    use: () => useSyncExternalStore(subscribe, get, get),
  };
}
