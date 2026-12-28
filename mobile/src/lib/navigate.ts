// Going somewhere by its address. The app's screens have the website's addresses, so a link, a
// redirect and a notification all come through here. A page only the website has (paying,
// joining) opens there, in a browser sheet over the app, already signed in.
import * as Linking from "expo-linking";
import { router, type Href } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Alert } from "react-native";
import { readScreen, run } from "~/lib/api";
import { siteUrl } from "~/lib/config";
import { readMe } from "~/lib/me";
import { refreshScreens } from "~/lib/use-screen";

const ON_WEBSITE = [/^\/orders\/[^/]+\/pay/, /^\/membership\/(join|card)/, /^\/reset-password\/./, /^\/documents\//, /^\/admin/];

export const isOnWebsite = (path: string) => ON_WEBSITE.some((p) => p.test(path));

export async function openOnWebsite(path: string): Promise<void> {
  try {
    const { result } = await run("openWebsite", path);
    await WebBrowser.openBrowserAsync(result!.url, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
    // Back from paying or joining: the order, the membership and the cart may all have changed.
    await Promise.all([readMe(), refreshScreens()]);
    const id = /^\/orders\/([^/]+)\/pay/.exec(path)?.[1];
    if (id && (await readScreen("order", { id }))?.order.status !== "pending") router.replace(`/orders/${id}` as Href);
  } catch {
    Alert.alert("That page didn't open", "Check your connection and try again.");
  }
}

export function go(path: string, how: "push" | "replace" = "push"): void {
  if (path.startsWith("http")) void WebBrowser.openBrowserAsync(path);
  else if (/^(mailto|tel):/.test(path)) void Linking.openURL(path);
  else if (isOnWebsite(path)) void openOnWebsite(path);
  else router[how](path as Href);
}

// One of the bottom icons: starts afresh from that page, so Back doesn't walk through every tab.
export function goToTab(path: string): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace(path as Href);
}

export const goBack = (fallback: string) => (router.canGoBack() ? router.back() : router.replace(fallback as Href));

export const signInFor = (path: string) => `/signin?next=${encodeURIComponent(path)}`;

export { siteUrl };
