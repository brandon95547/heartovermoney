// Notifications: a new message, an auction won, an event's reminder. The phone is asked for
// permission at the moment one first helps (opening Chat, registering, bidding), never when the
// app opens; the website keeps this phone's address while its owner is signed in.
import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { useEffect } from "react";
import { run } from "~/lib/api";
import { useUser } from "~/lib/me";
import { go } from "~/lib/navigate";
import { session } from "~/lib/session";
import { createStore } from "~/lib/store";

const PHONE = "hom_phone";

// Whether the phone allows them: null until it has been read.
export const allowed = createStore<Notifications.NotificationPermissionsStatus | null>(null);

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function tellWebsite(): Promise<void> {
  // The project's id comes with the Expo account; a build without one has no notifications.
  const projectId = Constants.easConfig?.projectId ?? (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId;
  if (!projectId || !session.get().token) return;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await run("addPhone", data);
    await AsyncStorage.setItem(PHONE, data);
  } catch (e) {
    // Tried again the next time the app opens.
    console.warn("Notifications aren't set up on this phone yet:", e);
  }
}

export async function askForNotifications(): Promise<void> {
  const now = await Notifications.getPermissionsAsync();
  const status = !now.granted && now.canAskAgain ? await Notifications.requestPermissionsAsync() : now;
  allowed.set(status);
  if (status.granted) await tellWebsite();
}

// Before signing out, so the next person on this phone doesn't get this one's messages.
export async function forgetPhone(): Promise<void> {
  const phone = await AsyncStorage.getItem(PHONE);
  if (!phone) return;
  await run("removePhone", phone);
  await AsyncStorage.removeItem(PHONE);
}

// Once, in the app's frame: keeps the phone's address current and follows a tapped notification.
export function useNotifications(): void {
  const userId = useUser()?.id;
  useEffect(() => {
    void Notifications.getPermissionsAsync().then((status) => { allowed.set(status); if (userId && status.granted) void tellWebsite(); });
  }, [userId]);

  const tapped = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const path = tapped?.notification.request.content.data?.path;
    // Only one of our own addresses, whatever a notification carries.
    if (typeof path === "string" && /^\/(?!\/)/.test(path)) go(path);
  }, [tapped]);
}
