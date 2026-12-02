// File storage abstraction: local disk for development, Vercel Blob in production.
//
// Why: Vercel Functions run on an ephemeral, often read-only filesystem, so
// writing photos/flyers to `public/uploads/...` (as the original Phase 1
// build did) won't persist once deployed. This module automatically uses
// Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set (which happens
// automatically once the Blob store is added to the Vercel project), and
// falls back to local disk for local development, with no code changes
// needed between the two.
//
// The "ref" returned by putFile() and stored in the database is either:
//   - a local path like "/uploads/listings/3/main_photo-cropped.jpg", or
//   - a full Vercel Blob https:// URL
// Both are valid <img src> values, and both can be read back with getFile().

import fs from "fs/promises";
import path from "path";

const PUBLIC_DIR = path.join(process.cwd(), "public");

function usingBlob(): boolean {
  return !!process.env.BLOB_READ_WRITE_TOKEN;
}

/**
 * Save a file under a logical key (e.g. "listings/3/main_photo-cropped.jpg")
 * and return a ref to store in the database / use as an <img src>.
 */
export async function putFile(
  key: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  if (usingBlob()) {
    const { put } = await import("@vercel/blob");
    const blob = await put(key, buffer, {
      access: "public",
      contentType,
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return blob.url;
  }

  const relPath = `/uploads/${key}`;
  const absPath = path.join(PUBLIC_DIR, "uploads", key);
  await fs.mkdir(path.dirname(absPath), { recursive: true });
  await fs.writeFile(absPath, buffer);
  return relPath;
}

/** Read back a file previously saved with putFile(), given its stored ref. */
export async function getFile(ref: string): Promise<Buffer> {
  if (ref.startsWith("http://") || ref.startsWith("https://")) {
    const res = await fetch(ref);
    if (!res.ok) throw new Error(`Failed to fetch stored file ${ref}: ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }

  const absPath = path.join(PUBLIC_DIR, ref.replace(/^\//, ""));
  return fs.readFile(absPath);
}

/** Delete a previously-stored file (best-effort; errors are swallowed). */
export async function deleteFile(ref: string): Promise<void> {
  try {
    if (ref.startsWith("http://") || ref.startsWith("https://")) {
      if (usingBlob()) {
        const { del } = await import("@vercel/blob");
        await del(ref);
      }
      return;
    }
    const absPath = path.join(PUBLIC_DIR, ref.replace(/^\//, ""));
    await fs.unlink(absPath);
  } catch {
    // best-effort cleanup only
  }
}
