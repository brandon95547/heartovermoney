// What stays readable without signal: who is signed in, and their cards and tickets, which are
// needed at a door that may have none. Erased when they sign out.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { decode, encode } from "@/lib/app-api/wire";

const NAMES = ["me", "passes"] as const;
type Name = (typeof NAMES)[number];
const key = (name: Name) => `hom_kept_${name}`;

export const keep = (name: Name, value: unknown) => AsyncStorage.setItem(key(name), encode(value));

export async function readKept<V>(name: Name): Promise<V | null> {
  try {
    const text = await AsyncStorage.getItem(key(name));
    return text ? (decode(text) as V) : null;
  } catch (e) {
    console.warn(`What was kept as ${name} can't be read:`, e);
    return null;
  }
}

export const forgetKept = () => AsyncStorage.multiRemove(NAMES.map(key));
