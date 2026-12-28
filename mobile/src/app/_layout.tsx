// The app's frame: its fonts, who is signed in, one stack of screens, and the bottom icons and
// the menu around them.
import { Montserrat_400Regular } from "@expo-google-fonts/montserrat/400Regular";
import { Montserrat_500Medium } from "@expo-google-fonts/montserrat/500Medium";
import { Montserrat_600SemiBold } from "@expo-google-fonts/montserrat/600SemiBold";
import { Montserrat_700Bold } from "@expo-google-fonts/montserrat/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect } from "react";
import { AppState, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { BottomNav } from "~/frame/nav";
import { MenuDrawer } from "~/frame/menu";
import { readMe } from "~/lib/me";
import { useNotifications } from "~/lib/notifications";
import { openSession, session } from "~/lib/session";
import { color } from "~/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fonts, fontError] = useFonts({ Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold });
  const { ready } = session.use();
  const drawn = ready && (fonts || !!fontError);

  useEffect(() => {
    void openSession().then(readMe);
    const back = AppState.addEventListener("change", (s) => { if (s === "active" && session.get().ready) void readMe(); });
    return () => back.remove();
  }, []);
  useEffect(() => { if (drawn) void SplashScreen.hideAsync(); }, [drawn]);

  if (!drawn) return null;
  return <Frame />;
}

function Frame() {
  useNotifications();
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: color.paper }}>
      <View style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper } }} />
      </View>
      <BottomNav />
      <MenuDrawer />
    </GestureHandlerRootView>
  );
}
