// Sign in with Apple. The app gets a signed identity token from the phone; the website sends the
// visitor to Apple, which posts the same kind of token back to /auth/apple/callback. Either way
// the token is checked against Apple's own keys, so no secret of ours is needed.
// APPLE_APP_ID is the app's bundle id; APPLE_SERVICE_ID is the website's Services ID.
import "server-only";
import { randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { siteUrl } from "@/lib/site";

export const APPLE_COOKIE = "hom_apple";

const appId = () => process.env.APPLE_APP_ID ?? "";
const serviceId = () => process.env.APPLE_SERVICE_ID ?? "";
const appleKeys = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

export const appleConfigured = () => Boolean(serviceId());

export function appleStart() {
  const state = randomBytes(24).toString("base64url");
  const nonce = randomBytes(24).toString("base64url");
  const url = new URL("https://appleid.apple.com/auth/authorize");
  url.search = new URLSearchParams({
    client_id: serviceId(), redirect_uri: `${siteUrl()}/auth/apple/callback`, response_type: "code id_token",
    response_mode: "form_post", scope: "name email", state, nonce,
  }).toString();
  return { url: url.toString(), state, nonce };
}

// The person behind a token from Apple, or null when it isn't a good one.
export async function applePerson(token: string, from: "app" | "website", nonce?: string) {
  const audience = from === "app" ? appId() : serviceId();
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
