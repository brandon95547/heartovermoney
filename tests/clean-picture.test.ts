// A saved picture carries none of the camera's hidden data, and stays the right way up.
import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { cleanPicture, hasHiddenData, UnreadablePicture } from "@/lib/clean-picture";

// A phone's portrait shot: stored on its side (40×20), marked to be turned, with a location.
const phonePhoto = () =>
  sharp({ create: { width: 40, height: 20, channels: 3, background: "#c33" } })
    .withExif({ IFD0: { Make: "Phone" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "33/1 44/1 0/1" } })
    .withMetadata({ orientation: 6 })
    .jpeg()
    .toBuffer();

test("the location and other hidden data are removed, and the photo stays upright", async () => {
  const photo = await phonePhoto();
  assert.equal(await hasHiddenData(photo), true);
  for (const ext of ["jpg", "png", "webp"]) {
    const clean = await cleanPicture(photo, ext);
    assert.equal(await hasHiddenData(clean), false, ext);
    const { width, height, format } = await sharp(clean).metadata();
    assert.deepEqual([width, height, format], [20, 40, ext === "jpg" ? "jpeg" : ext]);
  }
});

test("a file that isn't a picture is refused", async () => {
  await assert.rejects(cleanPicture(Buffer.from("not a picture"), "jpg"), UnreadablePicture);
  await assert.rejects(cleanPicture(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>'), "png"), UnreadablePicture);
});
