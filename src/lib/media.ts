// Who may be sent an uploaded picture. A posted photo that was taken off the wall keeps its file,
// so an admin can restore it, but only admins are sent it.
import "server-only";
import fs from "node:fs/promises";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { uploadPath } from "@/lib/uploads";

// Uploads are named with a UUID, so anything else is refused rather than looked up.
export const UPLOAD_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

// "photo": a posted photo on the wall. "removed": one taken off it. "other": a picture added in
// the admin panel.
export async function uploadKind(name: string): Promise<"photo" | "removed" | "other"> {
  const [photo] = await db.select({ removedAt: s.photos.removedAt }).from(s.photos).where(eq(s.photos.image, `/media/${name}`)).limit(1);
  if (!photo) return "other";
  return photo.removedAt ? "removed" : "photo";
}

// Whether anyone at all may be sent this address: an upload that is still on disk and hasn't been
// removed. Other addresses are not ours to decide. The image optimizer keeps its own copies, so
// src/proxy.ts asks this before it hands one out.
export async function isWithdrawn(address: string): Promise<boolean> {
  const name = /^\/media\/([^/]+)$/.exec(decodeURIComponent(new URL(address, "http://site").pathname))?.[1];
  if (!name) return false;
  if (!UPLOAD_NAME.test(name)) return true;
  const onDisk = await fs.access(uploadPath(name)).then(() => true, () => false);
  return !onDisk || (await uploadKind(name)) === "removed";
}
