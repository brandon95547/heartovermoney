// What a picture sent to the site may be. The browser asks before sending, the server before
// saving, and next.config.ts takes its request limits from here.

export const PICTURE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const PICTURE_ACCEPT = Object.keys(PICTURE_TYPES).join(",");
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
// One request: the pictures and the rest of the form. nginx in front allows 15 MB.
export const MAX_REQUEST_BYTES = 13 * 1024 * 1024;

// The reason a picture can't be taken, or null. `noun` is what the form calls them.
export function uploadProblem(file: File, noun = "Pictures"): string | null {
  if (!PICTURE_TYPES[file.type]) return `${noun} can be JPEG, PNG or WebP.`;
  if (file.size > MAX_UPLOAD_BYTES) return `${noun} can be up to 12 MB.`;
  return null;
}

// Asked in the browser: a request over the limit is cut off before the server's own check can
// answer, so everything a form is about to send has to fit, one picture or several.
export function formPictureProblem(form: FormData, noun = "Pictures"): string | null {
  const files = [...form.values()].filter((v): v is File => v instanceof File && v.size > 0);
  for (const file of files) {
    const problem = uploadProblem(file, noun);
    if (problem) return problem;
  }
  const total = files.reduce((sum, f) => sum + f.size, 0);
  return total > MAX_UPLOAD_BYTES ? `${noun} can be up to 12 MB together. Save some, then add the rest.` : null;
}
