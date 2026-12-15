/**
 * PDF upload settings shared by the browser and the server.
 * Keep this file free of Node-only imports: client components import it.
 */

export const MAX_PDF_BYTES = 15 * 1024 * 1024;

export type BlobAccess = "private" | "public";

/** A PDF's fingerprint: the lowercase hex SHA-256 of its bytes. */
export function isSha256Hex(value: string): boolean {
  return /^[0-9a-f]{64}$/.test(value);
}

/** SHA-256 of the bytes as lowercase hex, using Web Crypto (available in browsers and Node). */
export async function sha256Hex(bytes: ArrayBuffer | Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Every user's PDFs live under their own folder in the Blob store. */
export function pdfBlobFolder(userId: string): string {
  return `pdfs/${userId}/`;
}

/** Settings a client needs to upload straight to Vercel Blob, bypassing the serverless body limit. */
export interface DirectUploadConfig {
  folder: string;
  access: BlobAccess;
}

export function otherAccess(access: BlobAccess): BlobAccess {
  return access === "private" ? "public" : "private";
}

/** True when a Blob call failed because the store is public and we asked for private, or the reverse. */
export function isAccessMismatchError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  const msg = err.message.toLowerCase();
  return (
    err.name === "BlobAccessError" ||
    msg.includes("private store") ||
    msg.includes("public store") ||
    msg.includes("access")
  );
}
