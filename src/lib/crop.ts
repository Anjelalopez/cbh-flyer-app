import sharp from "sharp";

export interface CropBox {
  x: number; // left, in original image pixels
  y: number; // top, in original image pixels
  width: number;
  height: number;
}

/**
 * Given an image's real pixel dimensions and a target box aspect ratio
 * (width/height), compute the largest centered crop box, in the
 * ORIGINAL image's own pixel coordinates, that matches that aspect
 * ratio. This is the "auto-crop" default: a safe, sensible starting
 * point for every photo regardless of its original size or orientation.
 */
export function computeCenteredCrop(
  imageWidth: number,
  imageHeight: number,
  targetAspect: number
): CropBox {
  const imageAspect = imageWidth / imageHeight;

  if (imageAspect > targetAspect) {
    // Image is relatively wider than the box: crop the sides.
    const width = Math.round(imageHeight * targetAspect);
    const x = Math.round((imageWidth - width) / 2);
    return { x, y: 0, width, height: imageHeight };
  } else {
    // Image is relatively taller than the box: crop top/bottom.
    const height = Math.round(imageWidth / targetAspect);
    const y = Math.round((imageHeight - height) / 2);
    return { x: 0, y, width: imageWidth, height };
  }
}

/** Reads an image buffer's real pixel dimensions. */
export async function getImageDimensions(buffer: Buffer): Promise<{ width: number; height: number }> {
  const meta = await sharp(buffer).metadata();
  if (!meta.width || !meta.height) throw new Error("Could not read image dimensions");
  return { width: meta.width, height: meta.height };
}

/**
 * Crops a photo to the given box (in the ORIGINAL image's pixel
 * coordinates) and resizes it to the exact output pixel size requested
 * (normally the flyer box size scaled up for sharpness). Returns a
 * JPEG buffer.
 */
export async function cropAndResize(
  buffer: Buffer,
  box: CropBox,
  outputWidth: number,
  outputHeight: number
): Promise<Buffer> {
  return sharp(buffer)
    .extract({
      left: Math.max(0, Math.round(box.x)),
      top: Math.max(0, Math.round(box.y)),
      width: Math.round(box.width),
      height: Math.round(box.height),
    })
    .resize(Math.round(outputWidth), Math.round(outputHeight), { fit: "fill" })
    .jpeg({ quality: 92 })
    .toBuffer();
}
