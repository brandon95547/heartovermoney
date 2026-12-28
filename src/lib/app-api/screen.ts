// A screen of the app: what it needs in its address, and how its data is read.
import "server-only";
import { z } from "zod";

export type Screen<I, D> = { input: z.ZodType<I>; load: (input: I) => Promise<D | null> };

// `load` gives null for something that doesn't exist.
export const screen = <I, D>(input: z.ZodType<I>, load: (input: I) => Promise<D | null>): Screen<I, D> => ({ input, load });

export const nothing = z.object({});
export const bySlug = z.object({ slug: z.string().min(1).max(200) });
export const byId = z.object({ id: z.string().min(1).max(200) });

// Thrown by a screen only its owner can see, when nobody is signed in.
export class SignInNeeded extends Error {}
