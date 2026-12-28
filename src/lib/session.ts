// The session: a signed, httpOnly cookie holding the user's id and the session version it was
// made under, which a password change moves on (getUser in dal.ts compares them). Set and cleared only from
// Server Actions (Next.js does not allow cookies to be written while rendering).
import "server-only";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { db, schema } from "@/db";
import { moveGuestCartTo } from "@/lib/guest-cart";

const COOKIE = "hom_session";
const DAYS = 30;
const key = new TextEncoder().encode(process.env.SESSION_SECRET);

export async function createSession(userId: string) {
  const [user] = await db.select({ version: schema.users.sessionVersion }).from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  if (!user) throw new Error("No account to sign in.");
  const expires = new Date(Date.now() + DAYS * 86_400_000);
  const token = await new SignJWT({ userId, version: user.version })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires,
  });
  // Whatever they put in the cart before signing in comes with them.
  await moveGuestCartTo(userId);
}

export async function deleteSession() {
  (await cookies()).delete(COOKIE);
}

export async function readSession(): Promise<{ userId: string; version: number } | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    if (typeof payload.userId !== "string") return null;
    // Sessions from before versions existed have none, and count as the first.
    return { userId: payload.userId, version: typeof payload.version === "number" ? payload.version : 0 };
  } catch {
    return null;
  }
}
