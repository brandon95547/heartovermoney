// Carries a sign-in between the app and the website: the app opens the website's pay page
// already signed in, and Google's sign-in, which runs on the website, comes back to the app.
// A code works once, within a minute. One that travels to the app is tied to a secret only the app
// that asked for it holds: `check` is the secret's SHA-256, and the secret itself redeems it.
import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { hashToken, newResetToken } from "@/lib/password-reset";

const LIFE_MS = 60_000;

export async function newSignInCode(userId: string, check = ""): Promise<string> {
  const code = newResetToken();
  await db.delete(s.signInCodes).where(lt(s.signInCodes.expiresAt, new Date()));
  await db.insert(s.signInCodes).values({ codeHash: hashToken(code + check), userId, expiresAt: new Date(Date.now() + LIFE_MS) });
  return code;
}

export async function takeSignInCode(code: string, secret = ""): Promise<string | null> {
  const [row] = await db.delete(s.signInCodes)
    .where(and(eq(s.signInCodes.codeHash, hashToken(code + (secret && hashToken(secret)))), gt(s.signInCodes.expiresAt, new Date()))).returning({ userId: s.signInCodes.userId });
  return row?.userId ?? null;
}

// Where a sign-in may be handed back to: the app's own address, and the Expo Go app's while
// developing (APP_SCHEMES).
export function isAppAddress(address: string): boolean {
  const schemes = (process.env.APP_SCHEMES || "heartovermoney").split(",").map((x) => x.trim());
  return schemes.some((scheme) => address.startsWith(`${scheme}://`));
}
