import { del, get, head, put } from "@vercel/blob";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  isAccessMismatchError,
  MAX_PDF_BYTES,
  otherAccess,
  pdfBlobFolder,
  type BlobAccess,
  type DirectUploadConfig,
} from "@/lib/pdf-blob";

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

export function isRemoteFileUrl(filePath: string): boolean {
  return /^https?:\/\//i.test(filePath);
}

function getPreferredAccess(): BlobAccess {
  return process.env.BLOB_ACCESS?.toLowerCase() === "public" ? "public" : "private";
}

/**
 * Direct-to-Blob upload settings for this user, or null when Blob is not
 * configured (local development), where uploads go through the API route.
 */
export function getDirectUploadConfig(userId: string): DirectUploadConfig | null {
  if (!isBlobConfigured()) return null;
  return { folder: pdfBlobFolder(userId), access: getPreferredAccess() };
}

/**
 * Store a PDF binary in Vercel Blob when BLOB_READ_WRITE_TOKEN is configured,
 * falling back to local `./uploads` storage during local development.
 */
export async function uploadPdfBinary(params: {
  userId: string;
  docId: string;
  buffer: Buffer;
}): Promise<string> {
  const { userId, docId, buffer } = params;

  if (isBlobConfigured()) {
    const pathname = `${pdfBlobFolder(userId)}${docId}.pdf`;
    const primaryAccess = getPreferredAccess();
    const fallbackAccess = otherAccess(primaryAccess);

    try {
      const blob = await put(pathname, buffer, {
        access: primaryAccess,
        contentType: "application/pdf",
        addRandomSuffix: false,
        allowOverwrite: true,
      });
      return blob.url;
    } catch (err) {
      if (!isAccessMismatchError(err)) throw err;
      const blob = await put(pathname, buffer, {
        access: fallbackAccess,
        contentType: "application/pdf",
        addRandomSuffix: false,
        allowOverwrite: true,
      });
      return blob.url;
    }
  }

  if (process.env.VERCEL === "1") {
    throw new Error("BLOB_READ_WRITE_TOKEN is not configured for production PDF uploads.");
  }

  const uploadDir = path.join(process.cwd(), "uploads", userId);
  await mkdir(uploadDir, { recursive: true });
  const filePath = path.join(uploadDir, `${docId}.pdf`);
  await writeFile(filePath, buffer);
  return filePath;
}

/**
 * Read a stored PDF binary from Vercel Blob or local disk.
 */
export async function readPdfBinary(
  filePath: string
): Promise<ReadableStream<Uint8Array> | Buffer | null> {
  if (!filePath || filePath.startsWith("sample://")) return null;

  if (isRemoteFileUrl(filePath)) {
    const primaryAccess = getPreferredAccess();
    const fallbackAccess = otherAccess(primaryAccess);

    for (const access of [primaryAccess, fallbackAccess]) {
      try {
        const res = await get(filePath, { access });
        if (res?.statusCode === 200 && res.stream) {
          return res.stream;
        }
      } catch {
        // Try alternate store access mode before giving up
      }
    }
    return null;
  }

  try {
    return await readFile(filePath);
  } catch {
    return null;
  }
}

/**
 * Download a PDF the browser uploaded straight to Vercel Blob. Returns null
 * unless the blob exists in this user's folder and is within the size limit,
 * so a client cannot make the server ingest someone else's file.
 */
export async function readDirectUploadedPdf(
  blobUrl: string,
  userId: string
): Promise<{ buffer: Buffer; pathname: string; size: number } | null> {
  if (!isBlobConfigured() || !isRemoteFileUrl(blobUrl)) return null;

  const meta = await head(blobUrl).catch(() => null);
  if (!meta || !meta.pathname.startsWith(pdfBlobFolder(userId)) || meta.size > MAX_PDF_BYTES) {
    return null;
  }

  const stream = await readPdfBinary(meta.url);
  if (!stream) return null;
  const buffer = Buffer.isBuffer(stream) ? stream : Buffer.from(await new Response(stream).arrayBuffer());
  return { buffer, pathname: meta.pathname, size: meta.size };
}

/**
 * Remove a stored PDF binary from Vercel Blob or local disk.
 */
export async function deletePdfBinary(filePath: string): Promise<void> {
  if (!filePath || filePath.startsWith("sample://")) return;

  if (isRemoteFileUrl(filePath)) {
    if (isBlobConfigured()) {
      await del(filePath).catch(() => {});
    }
    return;
  }

  await unlink(filePath).catch(() => {});
}
