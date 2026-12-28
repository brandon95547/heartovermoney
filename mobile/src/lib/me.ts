// Who is signed in, what their cart holds and where Posts leads: read when the app opens and
// after anything that changes them.
import type { ScreenData } from "@/lib/app-api/screens";
import { ApiError, readScreen } from "~/lib/api";
import { keep, readKept } from "~/lib/kept";
import { keepToken, session } from "~/lib/session";
import { createStore } from "~/lib/store";

type Me = Omit<ScreenData<"me">, "token">;

const store = createStore<Me | null>(null);

export const useMe = store.use;
export const useUser = () => store.use()?.user ?? null;
export const getMe = store.get;

// Cards and tickets are kept as soon as the app knows who is signed in, not only once My cards
// has been opened: someone may buy a ticket and first look for it at the door.
async function keepPasses(): Promise<void> {
  const asked = session.get().token;
  try {
    const passes = await readScreen("passes", {});
    if (session.get().token === asked) await keep("passes", passes);
  } catch (e) {
    console.warn("The passes can't be kept on this phone:", e);
  }
}

export async function readMe(): Promise<void> {
  const asked = session.get().token;
  try {
    const { token, ...me } = await readScreen("me", {});
    if (session.get().token !== asked) return;
    store.set(me);
    if (token) await keepToken(token);
    if (me.user) {
      await keep("me", me);
      void keepPasses();
    }
    // The website no longer knows this sign-in (it ended, or the password changed).
    else if (asked && !me.user) await keepToken("");
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    // Without signal the app opens as the person who last used it, so their tickets are in reach.
    if (!store.get() && asked) {
      const kept = await readKept<Me>("me");
      if (kept && !store.get() && session.get().token === asked) store.set(kept);
    }
  }
}
