// A page of the account: someone signed out goes to sign in first, and comes back to it.
import { Redirect, usePathname } from "expo-router";
import { signInFor } from "~/lib/navigate";
import type { ScreenState } from "~/lib/use-screen";
import { Page } from "~/ui/page";

export function MemberPage<D>({ screen, ...page }: { screen: ScreenState<D> } & Omit<React.ComponentProps<typeof Page>, "screen">) {
  const here = usePathname();
  if (screen.error?.status === 401) return <Redirect href={signInFor(here) as "/signin"} />;
  return <Page screen={screen} {...page} />;
}
