// The bottom navigation, the same five icons as the website's (src/components/bottom-nav.tsx):
// the center one leads to the other section, and Home, Search and the right-hand icon follow
// the section the person is in.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGlobalSearchParams, usePathname } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SECTION_COOKIE, sectionOf, type Section } from "@/lib/sections";
import { useMe } from "~/lib/me";
import { goToTab } from "~/lib/navigate";
import { scrollToTop } from "~/lib/scroll";
import { createStore } from "~/lib/store";
import { color, size } from "~/theme";
import { DollarSign, Heart, House, MessageSquareMore, Search, ShoppingCart, User } from "~/ui/icons";
import { useColumn } from "~/ui/picture";
import { Tap } from "~/ui/press";

// The section of the last page that had one, for the pages shared by both.
const section = createStore<Section>("products");
void AsyncStorage.getItem(SECTION_COOKIE).then((s) => { if (s === "posts") section.set(s); }).catch(() => undefined);

export function BottomNav() {
  const pathname = usePathname();
  const { in: searchIn } = useGlobalSearchParams<{ in?: string }>();
  const { bottom } = useSafeAreaInsets();
  const { width } = useColumn();
  const me = useMe();
  const here = sectionOf(pathname, searchIn);
  const remembered = section.use();
  useEffect(() => {
    if (!here || here === section.get()) return;
    section.set(here);
    void AsyncStorage.setItem(SECTION_COOKIE, here).catch(() => undefined);
  }, [here]);

  const posts = (here ?? remembered) === "posts";
  const postsHome = me?.postsHome ?? "/events";
  const home = posts ? postsHome : "/";
  const dark = /^\/events\/[^/]+\/photos$/.test(pathname);
  const tint = dark ? color.paper : color.ink;

  const item = (to: string, label: string, Icon: typeof House, active: boolean, path = to) => (
    <Tap key={label} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: active }}
      onPress={() => (pathname === path ? scrollToTop() : goToTab(to))} style={[styles.item, !active && { opacity: 0.75 }]}>
      <Icon size={28} color={tint} strokeWidth={active ? 2 : 1.5} />
    </Tap>
  );

  return (
    <View accessibilityRole="tablist" style={[styles.nav, { paddingBottom: bottom }, dark ? styles.dark : styles.light]}>
      <View style={[styles.row, { width }]}>
        {item(home, "Home", House, pathname === home)}
        {item(posts ? "/search?in=posts" : "/search", "Search", Search, pathname === "/search", "/search")}
        <Tap accessibilityRole="tab" accessibilityLabel={posts ? "Go to Products" : "Go to Posts"} onPress={() => goToTab(posts ? "/" : postsHome)} style={styles.item}>
          <View style={[styles.circle, { borderColor: tint }]}>
            {posts ? <DollarSign size={16} color={tint} strokeWidth={2.5} /> : <Heart size={16} color={tint} fill={tint} strokeWidth={0} />}
          </View>
        </Tap>
        {item("/profile", "Profile", User, pathname.startsWith("/profile") || pathname === "/settings")}
        {posts ? item("/chat", "Chat", MessageSquareMore, pathname === "/chat" || pathname.startsWith("/chat/")) : item("/cart", "Cart", ShoppingCart, pathname === "/cart")}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { alignItems: "center" },
  light: { backgroundColor: color.paper, borderTopWidth: 1, borderColor: color.line },
  dark: { backgroundColor: color.ink },
  row: { height: size.nav - 1, flexDirection: "row" },
  item: { flex: 1, alignItems: "center", justifyContent: "center" },
  circle: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
