import sharp from "sharp";

// A photo carries hidden data: where and when it was taken, and on what. What is kept and served
// is a fresh encoding of the pixels alone, turned the way the camera said is up.

export class UnreadablePicture extends Error {
  constructor() {
    super("That picture couldn't be read. Try another one.");
  }
}

const FORMATS = ["jpeg", "png", "webp"];

// The picture re-encoded as `ext` (jpg, png or webp) with no metadata. Sharp drops it unless
// asked to keep it, and converts a wide-color photo to sRGB on the way.
export async function cleanPicture(bytes: Buffer, ext: string): Promise<Buffer> {
  try {
    const { format, pages = 1 } = await sharp(bytes).metadata();
    if (!FORMATS.includes(format)) throw new UnreadablePicture();
    // An animated picture keeps its frames; sharp can't turn one, and cameras don't make them.
    const image = pages > 1 ? sharp(bytes, { animated: true }) : sharp(bytes).autoOrient();
    if (ext === "png") return await image.png().toBuffer();
    if (ext === "webp") return await image.webp({ quality: 90 }).toBuffer();
    return await image.jpeg({ quality: 90 }).toBuffer();
  } catch (err) {
    if (!(err instanceof UnreadablePicture)) console.error("[pictures] couldn't read a picture:", err);
    throw new UnreadablePicture();
  }
}

// Whether a stored picture still carries any of that data.
export async function hasHiddenData(bytes: Buffer): Promise<boolean> {
  const { exif, xmp, iptc, comments, orientation } = await sharp(bytes).metadata();
  return Boolean(exif || xmp || iptc || comments?.length || orientation);
}
