// A page of the app: the header, one column of content that scrolls under it, and what shows
// while its data loads or when it can't be read.
import { usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useUser } from "~/lib/me";
import { goBack, signInFor } from "~/lib/navigate";
import { useTopScroll } from "~/lib/scroll";
import type { ScreenState } from "~/lib/use-screen";
import { color, size } from "~/theme";
import { Skeleton } from "~/ui/bits";
import { ChevronLeft } from "~/ui/icons";
import { useColumn } from "~/ui/picture";
import { Button, Go, IconButton } from "~/ui/press";
import { H, T } from "~/ui/text";

export function Header({ title, back, left, right }: {
  title: string;
  // Where Back leads when there is no earlier screen (the app was opened on this one).
  back?: string; left?: React.ReactNode; right?: React.ReactNode;
}) {
  const { top } = useSafeAreaInsets();
  const { width } = useColumn();
  return (
    <View style={[styles.header, { paddingTop: top }]}>
      <View style={[styles.bar, { width }]}>
        <View style={styles.side}>
          {back !== undefined
            ? <IconButton label="Back" onPress={() => goBack(back)}><ChevronLeft size={24} color={color.ink} strokeWidth={1.5} /></IconButton>
            : left}
        </View>
        <H weight="medium" caps={0.12} center numberOfLines={1} style={{ flex: 1 }}>{title}</H>
        <View style={styles.side}>{right}</View>
      </View>
    </View>
  );
}

type PageProps = {
  title?: string; back?: string; left?: React.ReactNode; right?: React.ReactNode;
  // Pulling down reads the page again.
  screen?: Pick<ScreenState<unknown>, "pulling" | "pull">;
  // What stays at the foot of the page while it scrolls.
  foot?: React.ReactNode; padded?: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle>;
};

export function Page({ title, back, left, right, screen, foot, padded = true, children, style }: PageProps) {
  const { top } = useSafeAreaInsets();
  const { width } = useColumn();
  const scroller = useTopScroll();
  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      {title !== undefined ? <Header title={title} back={back} left={left} right={right} /> : <View style={{ height: top, width, backgroundColor: color.paper }} />}
      <ScrollView ref={scroller} style={{ width, backgroundColor: color.paper }} contentContainerStyle={[styles.content, padded && styles.padded, style]} keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets contentInsetAdjustmentBehavior="never"
        refreshControl={screen && <RefreshControl refreshing={screen.pulling} onRefresh={screen.pull} tintColor={color.muted} />}>
        {children}
      </ScrollView>
      {foot && <View style={{ width, backgroundColor: color.paper }}>{foot}</View>}
    </View>
  );
}

// Shows `children` with the data once it is here; until then a placeholder, or why it isn't.
export function Loaded<D>({ screen, waiting, children }: { screen: ScreenState<D>; waiting?: React.ReactNode; children: (data: D) => React.ReactNode }) {
  const { data, error } = screen;
  const here = usePathname(), user = useUser();
  if (data !== undefined) return <>{children(data)}</>;
  if (!error) return <>{waiting ?? <View style={{ gap: 16 }} accessibilityLabel="Loading"><Skeleton height={220} /><Skeleton height={20} style={{ width: "60%" }} /><Skeleton height={80} /></View>}</>;
  if (error.status === 404) return <Problem title="We couldn't find that page" text="It may have moved, or it's no longer here." action="Go to the homepage" to="/" />;
  if (error.status === 401) return <Problem title="Please sign in" text="This page belongs to your account." action="Sign in" to={signInFor(here)} />;
  return (
    <Problem title={error.status ? "That didn't load" : "You're offline"} text={error.message} action="Try again" onPress={screen.pull}>
      {!error.status && user && <Go to="/profile/cards" style={styles.kept}><T weight="semibold" style={{ textDecorationLine: "underline" }}>My cards and tickets open without signal</T></Go>}
    </Problem>
  );
}

export function Problem({ title, text, action, to, onPress, dark, children }: { title: string; text: string; action: string; to?: string; onPress?: () => void; dark?: boolean; children?: React.ReactNode }) {
  return (
    <View style={styles.problem}>
      <H size={18} weight="bold" tone={dark ? "paper" : "ink"} center>{title}</H>
      <T tone={dark ? "paper" : "muted"} center>{text}</T>
      <Button look={dark ? "light" : "outline"} to={to} onPress={onPress} style={{ marginTop: 12 }}>{action}</Button>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: "center", backgroundColor: color.fog },
  header: { alignSelf: "stretch", alignItems: "center", backgroundColor: color.paper, borderBottomWidth: 1, borderColor: color.line, zIndex: 2 },
  bar: { height: size.header, flexDirection: "row", alignItems: "center" },
  side: { width: 48, alignItems: "center", justifyContent: "center" },
  content: { flexGrow: 1, paddingBottom: 40 },
  padded: { padding: size.gutter },
  kept: { minHeight: 44, justifyContent: "center", marginTop: 8 },
  problem: { alignItems: "center", gap: 6, paddingVertical: 64, paddingHorizontal: 24 },
});
