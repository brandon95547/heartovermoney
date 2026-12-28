// The next event (the calendar in the bottom bar): its card process on the client's chevrons,
// or word that it is on its way.
import { Redirect, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import Svg, { Defs, Path, Pattern, Rect } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CardProcess } from "~/features/events/card-process";
import { signInFor } from "~/lib/navigate";
import { useForm } from "~/lib/use-action";
import { useScreen } from "~/lib/use-screen";
import { color, size } from "~/theme";
import { Spinner } from "~/ui/bits";
import { Problem } from "~/ui/page";
import { Button, Go } from "~/ui/press";
import { T } from "~/ui/text";

export function NextEvent() {
  const forChat = useLocalSearchParams<{ for?: string }>().for === "chat";
  const { top } = useSafeAreaInsets();
  const { data, error, refresh } = useScreen("register", {});
  // Held here: registering makes this person registered, and what they got still has to show.
  const register = useForm("registerForEvent");

  let body;
  if (register.state?.done && data?.event) body = <CardProcess {...data} register={register} forChat={forChat} />;
  else if (error?.status === 401) return <Redirect href={signInFor(forChat ? "/chat" : "/events") as "/signin"} />;
  else if (!data) body = <View style={styles.middle}>{error ? <Problem title="The next event didn't load" text={error.message} action="Try again" onPress={() => void refresh()} dark /> : <Spinner tone="paper" />}</View>;
  else if (!data.event) body = <Closed title="The next event is on its way" text="Check back soon for the city and the date." />;
  else if (data.registered) return <Redirect href={forChat ? "/chat" : "/profile/cards"} />;
  else if (!data.options.length) body = <Closed title="Every card has been claimed" text={`All the collector cards for ${data.event.title} in ${data.event.cityName}, ${data.event.cityState} are spoken for.`} />;
  else body = <CardProcess {...data} register={register} forChat={forChat} />;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <Chevrons />
      <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={[styles.content, { paddingTop: top }]}>
        <Go to="/" hitSlop={8} style={styles.skip}><T weight="semibold" tone="paper">Skip</T></Go>
        {body}
      </ScrollView>
    </View>
  );
}

const Closed = ({ title, text }: { title: string; text: string }) => (
  <View style={styles.middle}>
    <T size={24} weight="bold" tone="paper" center leading={1.3}>{title}</T>
    <T tone="paper" center>{text}</T>
    <Button look="light" to="/">See the collection</Button>
  </View>
);

// The website's chevrons (public/chevrons.svg), fading in below the top bar.
const Chevrons = () => (
  <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" style={{ marginTop: 64 }}>
      <Defs>
        <Pattern id="chevrons" patternUnits="userSpaceOnUse" width={33} height={45} viewBox="0 0 56 46.5" preserveAspectRatio="none">
          <Path fill="#242424" d="M0 28 28 0 56 28v22.8L28 22.8 0 50.8zM0-18.5l28-28 28 28V4.3l-28-28-28 28z" />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#chevrons)" />
    </Svg>
    <View style={styles.fade} />
  </View>
);

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ink },
  content: { flexGrow: 1, width: "100%", maxWidth: size.column, alignSelf: "center" },
  skip: { alignSelf: "flex-end", minHeight: 44, justifyContent: "center", paddingHorizontal: 20 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 24, paddingHorizontal: 32, paddingBottom: 44 },
  fade: { position: "absolute", left: 0, right: 0, top: 64, height: 96, experimental_backgroundImage: `linear-gradient(to bottom, ${color.ink}, rgba(17,17,17,0))` },
});
