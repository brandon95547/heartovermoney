# 4. Removed photos are withheld, deleted records lose their files

**Context.** A removed photo left the wall, but `/media/<name>` still served it, and the image
optimizer kept its own resized copy for up to a year.

**Choice.** A removed photo keeps its file, so an admin can restore it, and `/media` sends it only
to an admin. `src/proxy.ts` asks the same question before `/_next/image` sends any upload, so a
cached copy isn't sent either. Admin screens show removed photos unoptimized, because the optimizer
fetches without the admin's cookie. Posted photos are no longer cached as `immutable`. Deleting a
piece, lot, film, card type or account deletes its files.

A browser that already showed a photo may keep its own copy for up to four hours.
