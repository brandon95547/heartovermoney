// A removed photo is withdrawn from the public, and a deleted record's files go with it.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { event, member } from "./fixtures";
import { db, schema as s } from "@/db";

test("a removed photo and a deleted file are no longer given out", async () => {
  process.env.UPLOAD_DIR = await fs.mkdtemp(path.join(os.tmpdir(), "hom-uploads-"));
  const { isWithdrawn, uploadKind } = await import("@/lib/media");
  const { deleteUploads, uploadPath } = await import("@/lib/uploads");
  const [me, at] = [await member(), await event()];
  const name = `${randomUUID()}.webp`;
  const address = `/media/${name}`;
  await fs.writeFile(uploadPath(name), "picture");
  const [photo] = await db.insert(s.photos).values({ userId: me.id, eventId: at.id, image: address, caption: "" }).returning();

  assert.equal(await uploadKind(name), "photo");
  assert.equal(await isWithdrawn(address), false);
  await db.update(s.photos).set({ removedAt: new Date(), removedBy: "admin" }).where(eq(s.photos.id, photo.id));
  assert.equal(await uploadKind(name), "removed");
  assert.equal(await isWithdrawn(address), true);
  assert.equal(await isWithdrawn(`/media/%${name.charCodeAt(0).toString(16)}${name.slice(1)}?v=1`), true);
  assert.equal(await isWithdrawn("/placeholders/x.webp"), false);

  await db.update(s.photos).set({ removedAt: null, removedBy: null }).where(eq(s.photos.id, photo.id));
  await deleteUploads([address, "/placeholders/x.webp", null]);
  await assert.rejects(fs.access(uploadPath(name)));
  assert.equal(await isWithdrawn(address), true);
});
