// Every screen the app can ask for, by name.
import "server-only";
import { account } from "@/lib/app-api/screens/account";
import { chat } from "@/lib/app-api/screens/chat";
import { events } from "@/lib/app-api/screens/events";
import { shop } from "@/lib/app-api/screens/shop";
import { stories } from "@/lib/app-api/screens/stories";

export const screens = { ...shop, ...events, ...chat, ...account, ...stories };

export type Screens = typeof screens;
export type ScreenName = keyof Screens;
export type ScreenInput<N extends ScreenName> = Parameters<Screens[N]["load"]>[0];
export type ScreenData<N extends ScreenName> = NonNullable<Awaited<ReturnType<Screens[N]["load"]>>>;
