// Shared by the admin panel's Server Actions: turning a refused change into the form's message,
// saving the pictures a form sent, and refreshing the site after a change.
import "server-only";
import { revalidatePath } from "next/cache";
import type { AdminState } from "@/components/admin-form";
import { AdminError } from "@/lib/admin";
import { SquareError } from "@/lib/payments/square";
import { UnreadablePicture } from "@/lib/clean-picture";
import { uploadProblem } from "@/lib/picture-rules";
import { chosenFiles, saveUpload } from "@/lib/uploads";

export async function attempt(run: () => Promise<AdminState>): Promise<AdminState> {
  try {
    return await run();
  } catch (err) {
    if (err instanceof AdminError) return { error: err.message };
    if (err instanceof SquareError) {
      console.error("[payments] admin change:", err.message);
      return { error: "Square didn't accept this, so nothing was changed. Try again in a moment." };
    }
    const code = (err as { cause?: { code?: string } }).cause?.code;
    if (code === "23503") return { error: "Something else on record still uses this, so it can't be deleted." };
    if (code === "23505") return { error: "That address (slug) or code is already used. Choose another." };
    throw err;
  }
}

export async function savePictures(form: FormData, key = "images") {
  const files = chosenFiles(form, key);
  for (const f of files) {
    const problem = uploadProblem(f);
    if (problem) throw new AdminError(problem);
  }
  try {
    return await Promise.all(files.map(saveUpload));
  } catch (err) {
    if (err instanceof UnreadablePicture) throw new AdminError(err.message);
    throw err;
  }
}

// Admin changes are rare and touch many pages, so the whole site is refreshed.
export const refreshSite = () => revalidatePath("/", "layout");
