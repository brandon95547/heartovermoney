// The picture limits a form is held to before it is sent.
import assert from "node:assert/strict";
import { test } from "node:test";
import { formPictureProblem, MAX_REQUEST_BYTES, MAX_UPLOAD_BYTES } from "@/lib/picture-rules";

const picture = (size: number, type = "image/jpeg") => new File([new Uint8Array(size)], "p", { type });
const form = (...files: File[]) => {
  const data = new FormData();
  data.set("caption", "Hello");
  for (const f of files) data.append("images", f);
  return data;
};

test("a picture up to 12 MB is sent, and one over it isn't", () => {
  assert.equal(formPictureProblem(form(picture(MAX_UPLOAD_BYTES))), null);
  assert.equal(formPictureProblem(form(picture(MAX_UPLOAD_BYTES + 1)), "Photos"), "Photos can be up to 12 MB.");
  assert.ok(MAX_REQUEST_BYTES > MAX_UPLOAD_BYTES);
});

test("several pictures have to fit one request together", () => {
  const half = MAX_UPLOAD_BYTES / 2;
  assert.equal(formPictureProblem(form(picture(half), picture(half))), null);
  assert.match(formPictureProblem(form(picture(half), picture(half + 1))) ?? "", /12 MB together/);
});

test("an empty file input is ignored, and another kind of file is refused", () => {
  assert.equal(formPictureProblem(form(picture(0, "application/octet-stream"))), null);
  assert.equal(formPictureProblem(form(picture(10, "image/heic"))), "Pictures can be JPEG, PNG or WebP.");
});
