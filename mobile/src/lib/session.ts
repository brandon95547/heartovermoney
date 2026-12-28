// Who is using the app: their sign-in, kept in the phone's keychain so they stay signed in, and
// the cart of someone who isn't signed in. Read once when the app opens, then from memory.
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { forgetKept } from "~/lib/kept";
import { createStore } from "~/lib/store";

const TOKEN = "hom_token";
const CART = "hom_cart";

export type Session = { ready: boolean; token: string; cart: string };

export const session = createStore<Session>({ ready: false, token: "", cart: "" });

export async function openSession(): Promise<void> {
  // A keychain that can't be read means signing in again, not an app that won't open.
  const [token, cart] = await Promise.all([SecureStore.getItemAsync(TOKEN).catch(() => null), AsyncStorage.getItem(CART).catch(() => null)]);
  session.set({ ready: true, token: token ?? "", cart: cart ?? "" });
}

export async function keepToken(token: string): Promise<void> {
  session.set({ ...session.get(), token });
  if (token) await SecureStore.setItemAsync(TOKEN, token);
  else await Promise.all([SecureStore.deleteItemAsync(TOKEN), forgetKept()]);
}

export async function keepCart(cart: string): Promise<void> {
  session.set({ ...session.get(), cart });
  if (cart) await AsyncStorage.setItem(CART, cart);
  else await AsyncStorage.removeItem(CART);
}
