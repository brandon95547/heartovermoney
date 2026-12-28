// The session: a signed token holding the user's id and the session version it was made under,
// which a password change moves on (getUser in dal.ts compares them). The website keeps it in an
// httpOnly cookie, set and cleared only from Server Actions and Route Handlers (Next.js does not
// allow cookies to be written while rendering). The app keeps it in the phone's keychain and
// sends it as a Bearer token.
import "server-only";
import { cookies, headers } from "next/headers";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { db, schema } from "@/db";
import { moveGuestCartTo } from "@/lib/guest-cart";

export const SESSION_COOKIE = "hom_session";
const DAYS = 30;
const key = new TextEncoder().encode(process.env.SESSION_SECRET);

async function newToken(userId: string) {
  const [user] = await db.select({ version: schema.users.sessionVersion }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user) throw new Error("No account to sign in.");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  const token = await new SignJWT({ userId, version: user.version })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key);
  return { token, expires };
}

export async function createSession(userId: string) {
  const { token, expires } = await newToken(userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires,
  });
  // Whatever they put in the cart before signing in comes with them.
  await moveGuestCartTo(userId);
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

type Session = { userId: string; version: number; issuedAt: Date };

export async function readSession(): Promise<Session | null> {
  const token = (await headers()).get("authorization")?.match(/^Bearer (.+)$/)?.[1] ?? (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (typeof payload.userId !== "string") return null;
    // Sessions from before versions existed have none, and count as the first.
    return { userId: payload.userId, version: typeof payload.version === "number" ? payload.version : 0, issuedAt: new Date((payload.iat ?? 0) * 1000) };
  } catch {
    return null;
  }
}

// A fresh token once the present one is over a week old, so someone who uses the app stays
// signed in. Call it only for a session getUser has accepted.
const RENEW_AFTER = 7 * 86_400_000;

export async function renewedToken(): Promise<string | undefined> {
  const session = await readSession();
  if (!session || Date.now() - session.issuedAt.getTime() < RENEW_AFTER) return undefined;
  return (await newToken(session.userId)).token;
}
