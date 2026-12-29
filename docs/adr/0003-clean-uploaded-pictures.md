# 3. Uploaded pictures are re-encoded

**Context.** A phone photo carries hidden data, including where it was taken. Posted photos
were saved and served byte for byte, so anyone could read it from the public photo wall.

**Choice.** `saveUpload` re-encodes every picture with `sharp` (already installed by Next, now a
direct dependency), turned upright, with no metadata. Re-encoding, rather than cutting out
metadata blocks, also drops anything appended to the file and refuses files that aren't pictures.
The original isn't kept: nothing needs it.

**Cleaning stored pictures.** `scripts/clean-uploads.ts`, safe to run again.
