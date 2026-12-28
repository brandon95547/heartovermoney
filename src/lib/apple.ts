// Sign in with Apple. The app gets a signed identity token from the phone; the website sends the
// visitor to Apple, which posts the same kind of token back to /auth/apple/callback. Either way
// the token is checked against Apple's own keys. APPLE_APP_ID is the app's bundle id;
// APPLE_SERVICE_ID is the website's Services ID. Ending the link when an account is deleted needs
// a key of ours too: APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY (the .p8 file, in base64).
import "server-only";
import { randomBytes } from "node:crypto";
import { SignJWT, createRemoteJWKSet, importPKCS8, jwtVerify } from "jose";
import type { AppleLink } from "@/db/schema";
import { siteUrl } from "@/lib/site";

export const APPLE_COOKIE = "hom_apple";

const appId = () => process.env.APPLE_APP_ID ?? "";
const serviceId = () => process.env.APPLE_SERVICE_ID ?? "";
const appleKeys = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

type From = "app" | "website";
const clientFor = (from: From) => (from === "app" ? appId() : serviceId());
const returnUrl = () => `${siteUrl()}/auth/apple/callback`;

export const appleConfigured = () => Boolean(serviceId());

export function appleStart() {
  const state = randomBytes(24).toString("base64url");
  const nonce = randomBytes(24).toString("base64url");
  const url = new URL("https://appleid.apple.com/auth/authorize");
  url.search = new URLSearchParams({
    client_id: serviceId(), redirect_uri: returnUrl(), response_type: "code id_token",
    response_mode: "form_post", scope: "name email", state, nonce,
  }).toString();
  return { url: url.toString(), state, nonce };
}

// The person behind a token from Apple, or null when it isn't a good one.
export async function applePerson(token: string, from: From, nonce?: string) {
  const audience = clientFor(from);
  if (!audience) return null;
  try {
    const { payload } = await jwtVerify(token, appleKeys, { issuer: "https://appleid.apple.com", audience });
    if (nonce && payload.nonce !== nonce) return null;
    if (typeof payload.sub !== "string" || typeof payload.email !== "string" || String(payload.email_verified) !== "true") return null;
    return { appleId: payload.sub, email: payload.email.toLowerCase() };
  } catch {
    return null;
  }
}

// Asks Apple with a secret we sign ourselves, or gives null when our key isn't set up.
async function askApple(path: "token" | "revoke", clientId: string, fields: Record<string, string>) {
  const { APPLE_TEAM_ID: team, APPLE_KEY_ID: keyId, APPLE_PRIVATE_KEY: key } = process.env;
  if (!team || !keyId || !key || !clientId) return null;
  const secret = await new SignJWT().setProtectedHeader({ alg: "ES256", kid: keyId })
    .setIssuer(team).setSubject(clientId).setAudience("https://appleid.apple.com").setIssuedAt().setExpirationTime("5m")
    .sign(await importPKCS8(Buffer.from(key, "base64").toString(), "ES256"));
  const res = await fetch(`https://appleid.apple.com/auth/${path}`, {
    method: "POST", signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({ client_id: clientId, client_secret: secret, ...fields }),
  });
  if (!res.ok) throw new Error(`Apple answered ${res.status} to ${path}`);
  return res;
}

// Trades the one-time code from a sign-in for the link to keep.
export async function appleLink(code: string, from: From): Promise<AppleLink | null> {
  const clientId = clientFor(from);
  const res = await askApple("token", clientId, { code, grant_type: "authorization_code", ...(from === "website" && { redirect_uri: returnUrl() }) });
  const { refresh_token: refreshToken } = ((await res?.json()) ?? {}) as { refresh_token?: string };
  return refreshToken ? { clientId, refreshToken } : null;
}

// True once Apple has ended the link.
export const endAppleLink = async ({ clientId, refreshToken }: AppleLink) =>
  Boolean(await askApple("revoke", clientId, { token: refreshToken, token_type_hint: "refresh_token" }));
