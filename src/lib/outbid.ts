// Telling a bidder that someone has passed their bid, so they can come back: on their phone
// (src/lib/push.ts) and by email. The bid stands whether or not either one goes.
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { money } from "@/lib/format";
import { sendMail } from "@/lib/mail";
import { notify } from "@/lib/push";
import { siteUrl } from "@/lib/site";

export async function tellOutbid({ userId, lotId, title, cents }: { userId: string; lotId: string; title: string; cents: number }): Promise<void> {
  const path = `/auctions/${lotId}`;
  await notify([userId], { title: "You've been outbid", body: `"${title}" is now at ${money(cents)}.`, path });
  try {
    const [user] = await db.select({ email: s.users.email, name: s.users.displayName }).from(s.users).where(eq(s.users.id, userId)).limit(1);
    if (!user) return;
    await sendMail({
      to: user.email,
      subject: `You've been outbid on "${title}"`,
      text: `Hi ${user.name},\n\nSomeone bid ${money(cents)} on "${title}", which is more than your bid. Bid again while the auction is open:\n${siteUrl()}${path}\n\nHeart Over Money`,
    });
  } catch (err) {
    console.error(`[mail] outbid bidder on lot ${lotId} not told:`, err);
  }
}
