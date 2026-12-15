/**
 * PDF upload settings shared by the browser and the server.
 * Keep this file free of Node-only imports: client components import it.
 */

export const MAX_PDF_BYTES = 15 * 1024 * 1024;

export type BlobAccess = "private" | "public";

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
