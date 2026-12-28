// The ☰ menu, laid out like the website's (src/components/menu-drawer.tsx): the mark, the
// sections of the site, and the person signed in at the bottom. One drawer over the whole app,
// opened by the ☰ button of the home pages.
import { usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { isMenuCurrent, menuSections } from "@/lib/menu";
import { VIP_FROM } from "@/lib/membership";
import { useMe } from "~/lib/me";
import { go, signInFor } from "~/lib/navigate";
import { createStore } from "~/lib/store";
import { useCloseOnMove } from "~/lib/use-close-on-move";
import { color, radius } from "~/theme";
import { Initial } from "~/ui/bits";
import { ChevronRight, Menu, X } from "~/ui/icons";
import { Logo } from "~/ui/logo";
import { Button, IconButton, Tap } from "~/ui/press";
import { SectionLabel, T } from "~/ui/text";

const open = createStore(false);

export function MenuButton({ dark = false }: { dark?: boolean }) {
  return (
    <IconButton label="Menu" onPress={() => open.set(true)} style={dark && { backgroundColor: color.onDark }}>
      <Menu size={24} color={dark ? color.paper : color.ink} strokeWidth={1.5} />
    </IconButton>
  );
}

export function MenuDrawer() {
  const wanted = open.use();
  const [shown, setShown] = useState(false);
  if (wanted && !shown) setShown(true);
  if (!shown) return null;
  return <Drawer wanted={wanted} onClosed={() => setShown(false)} />;
}

const close = () => open.set(false);

function Drawer({ wanted, onClosed }: { wanted: boolean; onClosed: () => void }) {
  const { width: screen } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const width = Math.min(screen * 0.85, 384);
  const me = useMe();
  const pathname = usePathname();
  useCloseOnMove(wanted, close);
  const still = useReducedMotion();
  // How far the drawer is open, 0 to 1; a finger on it moves it directly.
  const at = useSharedValue(0);

  useEffect(() => {
    at.set(withTiming(wanted ? 1 : 0, { duration: still ? 0 : 220 }, (done) => { if (done && !wanted) scheduleOnRN(onClosed); }));
    const back = BackHandler.addEventListener("hardwareBackPress", () => { close(); return true; });
    return () => back.remove();
  }, [wanted, at, still, onClosed]);

  const swipe = Gesture.Pan().activeOffsetX([-12, 12]).failOffsetY([-12, 12])
    .onUpdate((e) => { at.set(Math.min(1, Math.max(0, 1 + e.translationX / width))); })
    .onEnd((e) => { if (e.translationX < -64 || e.velocityX < -600) scheduleOnRN(close); else at.set(withTiming(1)); });
  const panel = useAnimatedStyle(() => ({ transform: [{ translateX: (at.get() - 1) * width }] }));
  const shade = useAnimatedStyle(() => ({ opacity: at.get() }));

  const to = (path: string) => { close(); if (path !== pathname) go(path); };
  const user = me?.user;
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={close}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color.scrim }, shade]}>
        <Pressable accessibilityLabel="Close menu" style={StyleSheet.absoluteFill} onPress={close} />
      </Animated.View>
      <GestureDetector gesture={swipe}>
        <Animated.View style={[styles.panel, { width, paddingTop: top }, panel]}>
          <View style={styles.top}>
            <Tap accessibilityRole="link" accessibilityLabel="Heart Over Money home" onPress={() => to("/")} style={{ height: 44, justifyContent: "center" }}><Logo size={40} /></Tap>
            <IconButton label="Close menu" onPress={close}><X size={20} color={color.ink} strokeWidth={1.5} /></IconButton>
          </View>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingVertical: 8 }}>
            {menuSections(me?.postsHome ?? "/events").map((s) => (
              <View key={s.title} style={styles.section}>
                <SectionLabel tone="muted" style={{ marginBottom: 4 }}>{s.title}</SectionLabel>
                {s.links.map(([href, label]) => {
                  const current = isMenuCurrent(href, pathname);
                  return (
                    <Tap key={label} accessibilityRole="link" accessibilityState={{ selected: current }} onPress={() => to(href)} style={[styles.link, current && { backgroundColor: color.ink }]}>
                      <T caps={0.025} weight={current ? "semibold" : "regular"} tone={current ? "paper" : "ink"}>{label}</T>
                    </Tap>
                  );
                })}
              </View>
            ))}
          </ScrollView>
          <View style={[styles.person, { paddingBottom: Math.max(16, bottom) }]}>
            {user ? (
              <>
                <Tap accessibilityRole="link" accessibilityLabel={`${user.displayName}, your profile`} onPress={() => to("/profile")} style={styles.who}>
                  <Initial name={user.displayName} />
                  <View style={{ flex: 1 }}>
                    <T size={16} weight="semibold" numberOfLines={1}>{user.displayName}</T>
                    {!!user.tagline && <T tone="muted" numberOfLines={1}>{user.tagline}</T>}
                  </View>
                  <ChevronRight size={20} color={color.ink} />
                </Tap>
                {user.isVip
                  ? <View style={styles.vip}><T tone="vip" center>You’re a VIP: the art is open to you.</T></View>
                  : <Tap accessibilityRole="link" onPress={() => to("/membership")} style={styles.vip}><T tone="vip" center>Become a VIP from {VIP_FROM} a month</T></Tap>}
              </>
            ) : (
              <View style={{ flexDirection: "row", gap: 12 }}>
                <Button look="black" height={44} style={styles.half} onPress={() => to(signInFor(pathname))}>Sign in</Button>
                <Button look="outline" height={44} style={styles.half} onPress={() => to(`/signup?next=${encodeURIComponent(pathname)}`)}>Create account</Button>
              </View>
            )}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: color.paper },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, borderBottomWidth: 1, borderColor: color.line },
  section: { paddingHorizontal: 16, paddingVertical: 12 },
  link: { marginHorizontal: -12, paddingHorizontal: 12, minHeight: 44, justifyContent: "center", borderRadius: radius.md },
  person: { borderTopWidth: 1, borderColor: color.line, padding: 16 },
  who: { flexDirection: "row", alignItems: "center", gap: 12 },
  vip: { marginTop: 12, minHeight: 44, justifyContent: "center", borderRadius: radius.md, backgroundColor: color.vipTint, paddingHorizontal: 12, paddingVertical: 8 },
  half: { flex: 1, paddingHorizontal: 8 },
});
