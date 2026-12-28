// The one way the app talks to the website: reading a screen, and doing something.
import { File } from "expo-file-system";
import type { ActionArgs, ActionResult, ArgsActionName, FormActionName } from "@/lib/app-api/actions";
import type { ScreenData, ScreenInput, ScreenName } from "@/lib/app-api/screens";
import { APP_HEADER, GUEST_CART_HEADER, decode, type ActionReply } from "@/lib/app-api/wire";
import { SITE_URL } from "~/lib/config";
import { keepCart, keepToken, session } from "~/lib/session";

// A picture kept on the phone, by its address there; its name and kind come from the file.
export type Photo = { uri: string };
export type Fields = Record<string, string | string[] | Photo | undefined>;

const TIMEOUT = 20_000;
// A photo over a slow connection takes longer than anything else the app sends.
const PHOTO_TIMEOUT = 90_000;

export class ApiError extends Error {
  // 0: the website couldn't be reached.
  constructor(readonly status: number, message: string) { super(message); }
}

const OFFLINE = "No connection. Check your signal and try again.";
const FAILED = "Something went wrong. Please try again.";

async function request(path: string, init: RequestInit = {}, timeout = TIMEOUT): Promise<unknown> {
  const { token, cart } = session.get();
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  try {
    const res = await fetch(`${SITE_URL}/api/app/${path}`, {
      ...init, credentials: "omit", signal: stop.signal,
      headers: {
        ...init.headers, [APP_HEADER]: "1",
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(cart && { [GUEST_CART_HEADER]: cart }),
      },
    });
    const text = await res.text();
    if (res.ok) return decode(text);
    throw new ApiError(res.status, FAILED);
  } catch (e) {
    if (e instanceof ApiError) throw e;
    console.warn(`${path.split("?")[0]} wasn't reached:`, e);
    throw new ApiError(0, OFFLINE);
  } finally {
    clearTimeout(timer);
  }
}

export function readScreen<N extends ScreenName>(name: N, input: ScreenInput<N>): Promise<ScreenData<N>> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (value !== undefined && value !== "") query.set(key, String(value));
  }
  const q = query.toString();
  return request(`screens/${name}${q ? `?${q}` : ""}`) as Promise<ScreenData<N>>;
}

async function act<R>(name: string, init: RequestInit, timeout?: number): Promise<ActionReply<R>> {
  const reply = await request(`actions/${name}`, { method: "POST", ...init }, timeout) as ActionReply<R>;
  if (reply.token !== undefined) await keepToken(reply.token);
  if (reply.cart !== undefined) await keepCart(reply.cart);
  return reply;
}

const json = (body: unknown): RequestInit => ({ headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const run = <N extends ArgsActionName>(name: N, ...args: ActionArgs<N>) =>
  act<ActionResult<N>>(name, json({ args }));

const isPhoto = (v: Fields[string]): v is Photo => typeof v === "object" && !Array.isArray(v);

export function sendForm<N extends FormActionName>(name: N, fields: Fields): Promise<ActionReply<ActionResult<N>>> {
  if (!Object.values(fields).some(isPhoto)) return act(name, json({ form: fields }));
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) continue;
    // Expo's fetch reads the bytes from its own File; React Native's { uri, name, type } fails in it.
    if (isPhoto(value)) form.append(key, new File(value.uri) as unknown as Blob);
    else for (const v of [value].flat()) form.append(key, v);
  }
  return act(name, { body: form }, PHOTO_TIMEOUT);
}
