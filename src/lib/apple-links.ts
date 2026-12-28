// Each person's link with Sign in with Apple: kept when they sign in, so it can be ended when they
// delete their account, as Apple requires.
import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { appleLink, endAppleLink } from "@/lib/apple";

// Signing in has already worked by now, so a failure is only logged; the next sign-in tries again.
export async function keepAppleLink(userId: string, code: string, from: "app" | "website") {
  try {
    const link = await appleLink(code, from);
    if (link) await db.update(s.users).set({ appleLink: link }).where(eq(s.users.id, userId));
  } catch (err) {
    console.error("[apple] link not kept:", err);
  }
}

// Ends the link of everyone who has deleted their account. One Apple didn't end stays, and is
// tried again every hour.
export async function endAppleLinks() {
  const left = await db.select({ id: s.users.id, link: s.users.appleLink }).from(s.users).where(and(isNotNull(s.users.appleLink), isNotNull(s.users.deletedAt)));
  for (const { id, link } of left) {
    try {
      if (link && await endAppleLink(link)) await db.update(s.users).set({ appleLink: null }).where(eq(s.users.id, id));
    } catch (err) {
      console.error("[apple] link not ended:", err);
    }
  }
}
