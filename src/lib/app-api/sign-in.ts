// Signing in from the app, and going from the app to a page of the website already signed in.
import "server-only";
import { z } from "zod";
import { applePerson } from "@/lib/apple";
import { getUser } from "@/lib/dal";
import { safeNext } from "@/lib/next-path";
import { accountFor } from "@/lib/outside-account";
import { createSession } from "@/lib/session";
import { newSignInCode, takeSignInCode } from "@/lib/sign-in-code";
import { siteUrl } from "@/lib/site";

type Result = { error?: string } | undefined;

const EXPIRED = { error: "That sign-in ran out. Please try again." };

// After signing in with Google on the website: the one-time code it gave the app, with the
// secret the app started from.
export async function exchangeCode({ code, secret }: { code: string; secret: string }): Promise<Result> {
  const userId = await takeSignInCode(code, secret);
  if (!userId) return EXPIRED;
  await createSession(userId);
}

export const appleInput = z.object({ token: z.string().max(5000), nonce: z.string().max(200), name: z.string().trim().max(80).default("") });

export async function signInWithApple({ token, nonce, name }: z.infer<typeof appleInput>): Promise<Result> {
  const person = await applePerson(token, "app", nonce);
  if (!person) return { error: "Apple couldn't sign you in. Please try again." };
  await createSession(await accountFor({ ...person, name }));
}

// The address that opens a page of the website signed in as the same person.
export async function openWebsite(to: string): Promise<{ url: string }> {
  const user = await getUser(), path = safeNext(to);
  if (!user) return { url: `${siteUrl()}${path}` };
  return { url: `${siteUrl()}/auth/app?code=${await newSignInCode(user.id)}&to=${encodeURIComponent(path)}` };
}
