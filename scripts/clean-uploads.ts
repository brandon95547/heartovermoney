// Takes the hidden data (where a photo was taken, and the rest) off the pictures already in the
// upload folder, keeping their names. New uploads are cleaned as they are saved. Safe to run
// again: a picture with nothing hidden is left alone.
import fs from "node:fs/promises";
import path from "node:path";
import { cleanPicture, hasHiddenData } from "@/lib/clean-picture";
import { UPLOAD_DIR, uploadPath } from "@/lib/uploads";

async function main() {
  const names = (await fs.readdir(UPLOAD_DIR)).filter((n) => /\.(jpg|png|webp)$/.test(n));
  let cleaned = 0;
  let failed = 0;
  for (const name of names) {
    try {
      const bytes = await fs.readFile(uploadPath(name));
      if (!(await hasHiddenData(bytes))) continue;
      // Written beside it and moved over, so a picture is never served half written.
      const temp = uploadPath(`${name}.tmp`);
      await fs.writeFile(temp, await cleanPicture(bytes, path.extname(name).slice(1)));
      await fs.rename(temp, uploadPath(name));
      cleaned++;
    } catch (err) {
      failed++;
      console.error(`[clean uploads] ${name} is unchanged:`, err);
    }
  }
  console.log(`${names.length} pictures checked, ${cleaned} cleaned, ${failed} failed.`);
  if (failed) process.exitCode = 1;
}

main();
