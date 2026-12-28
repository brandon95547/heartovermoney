"use server";

// Reports from the community: take the photo down, or keep it. Either way the report is handled.
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/db";
import { adminActor } from "@/lib/admin";
import { isUuid } from "@/lib/admin-forms";

export async function settleReport(form: FormData) {
  await adminActor();
  const id = form.get("id");
  if (!isUuid(id)) return;
  const [report] = await db.update(s.reports).set({ handledAt: new Date() }).where(eq(s.reports.id, id)).returning({ photoId: s.reports.photoId });
  if (report?.photoId && form.get("remove")) {
    await db.update(s.photos).set({ removedAt: new Date(), removedBy: "admin" }).where(and(eq(s.photos.id, report.photoId), isNull(s.photos.removedAt)));
  }
  revalidatePath("/", "layout");
}
