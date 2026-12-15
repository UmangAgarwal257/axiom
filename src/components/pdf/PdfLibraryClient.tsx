"use client";

import { ArrowRight, FileText, Trash, UploadSimple } from "@phosphor-icons/react";
import { upload } from "@vercel/blob/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  isAccessMismatchError,
  MAX_PDF_BYTES,
  otherAccess,
  sha256Hex,
  type DirectUploadConfig,
} from "@/lib/pdf-blob";

interface DocItem {
  id: string;
  title: string;
  fileName: string;
  fileSize: number;
  totalPages: number;
  summary: string | null;
  createdAt: string | Date;
}

/** Upload the file to Vercel Blob from the browser, retrying with the other access mode if the store disagrees. */
async function uploadToBlob(
  file: File,
  { folder, access }: DirectUploadConfig,
  onProgress: (percentage: number) => void
) {
  const baseName = file.name.replace(/\.pdf$/i, "").replace(/[^\w.-]+/g, "_") || "document";
  const pathname = `${folder}${baseName}.pdf`;
  const options = {
    handleUploadUrl: "/api/pdf/upload/token",
    contentType: "application/pdf",
    // Split large files into parallel, retryable parts.
    multipart: file.size > 5 * 1024 * 1024,
    onUploadProgress: ({ percentage }: { percentage: number }) => onProgress(percentage),
  };
  try {
    return await upload(pathname, file, { ...options, access });
  } catch (err) {
    if (!isAccessMismatchError(err)) throw err;
    return upload(pathname, file, { ...options, access: otherAccess(access) });
  }
}

const INDEXING_STATUS = "Indexing PDF...";

/** The id of the user's existing copy of this exact file, so it can be opened instead of re-uploaded. */
async function findExistingDocument(file: File): Promise<string | null> {
  try {
    const hash = await sha256Hex(await file.arrayBuffer());
    const res = await fetch(`/api/pdf/lookup?sha256=${hash}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { document: { id: string } | null };
    return data.document?.id ?? null;
  } catch {
    // The server checks for duplicates again, so a failed pre-check only costs an upload.
    return null;
  }
}

/**
 * Production uploads go browser → Blob (no serverless body limit); local dev posts the file directly.
 * Reports what is happening through `onStatus` so the button can show upload progress, then indexing.
 */
async function sendPdf(
  file: File,
  directUpload: DirectUploadConfig | null,
  onStatus: (status: string) => void
): Promise<Response> {
  if (!directUpload) {
    onStatus(INDEXING_STATUS);
    const form = new FormData();
    form.append("file", file);
    return fetch("/api/pdf/upload", { method: "POST", body: form });
  }

  onStatus("Uploading 0%...");
  const blob = await uploadToBlob(file, directUpload, (percentage) =>
    onStatus(`Uploading ${Math.floor(percentage)}%...`)
  );
  onStatus(INDEXING_STATUS);
  return fetch("/api/pdf/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ blobUrl: blob.url, fileName: file.name }),
  });
}

export function PdfLibraryClient({
  initialDocs,
  directUpload,
}: {
  initialDocs: DocItem[];
  directUpload: DirectUploadConfig | null;
}) {
  const router = useRouter();
  const [docs, setDocs] = useState<DocItem[]>(initialDocs);
  /** Button label while an upload is in progress; null when idle. */
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const uploading = uploadStatus !== null;
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploadStatus("Preparing...");
    setError(null);
    try {
      if (file.size > MAX_PDF_BYTES) {
        throw new Error("File exceeds the 15 MB limit.");
      }
      setUploadStatus("Checking library...");
      const existingId = await findExistingDocument(file);
      if (existingId) {
        router.push(`/pdf/${existingId}`);
        return;
      }

      const res = await sendPdf(file, directUpload, setUploadStatus);
      const raw = await res.text();
      let data: { error?: string; document?: { id: string } } = {};
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {};
      } catch {
        // Non-JSON proxy/platform error page
      }
      if (!res.ok || !data.document?.id) {
        throw new Error(data.error ?? "Upload failed.");
      }
      router.push(`/pdf/${data.document.id}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to index PDF.");
      setUploadStatus(null);
    }
  }

  async function handleDelete(id: string) {
    await fetch(`/api/pdf/${id}`, { method: "DELETE" });
    setDocs((prev) => prev.filter((d) => d.id !== id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-ink-border pb-5">
        <div>
          <span className="inline-block rounded-full border-2 border-ink-border bg-pop-sky px-3 py-0.5 text-xs font-bold text-[#18181B]">
            PDF Studio
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
            Document Library
          </h1>
          <p className="mt-1 text-sm text-muted">
            Upload textbooks, papers, or lecture slides for page-cited question answering.
          </p>
        </div>

        <label className="btn-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm">
          <UploadSimple className="h-4 w-4" weight="bold" />
          <span className="tabular-nums">{uploadStatus ?? "Upload PDF"}</span>
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={uploading}
            className="hidden"
            onChange={(e) => handleUpload(e.target.files?.[0])}
          />
        </label>
      </div>

      {error && (
        <div className="rounded-xl border-2 border-ink-border bg-pastel-red-bg px-4 py-3 text-xs font-semibold text-pastel-red-fg">
          {error}
        </div>
      )}

      {docs.length === 0 ? (
        <div className="brutal-card p-14 text-center space-y-3">
          <FileText className="mx-auto h-9 w-9 text-ink" weight="bold" />
          <h2 className="font-display text-xl font-bold text-ink">No PDFs indexed yet</h2>
          <p className="mx-auto max-w-md text-xs text-muted">
            Upload a PDF (up to 15 MB) to extract per-page passages and query them with clickable
            citations.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {docs.map((doc) => (
            <div
              key={doc.id}
              className="brutal-card brutal-card-hover flex flex-col justify-between p-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center rounded-full border-2 border-ink-border bg-pop-sky px-2.5 py-0.5 text-xs font-bold text-[#18181B]">
                    {doc.totalPages} pages
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id)}
                    aria-label="Delete document"
                    className="text-muted hover:text-pastel-red-fg"
                  >
                    <Trash className="h-4 w-4" weight="bold" />
                  </button>
                </div>

                <div>
                  <h3 className="font-display text-lg font-bold tracking-tight text-ink">
                    {doc.title}
                  </h3>
                  <p className="mt-0.5 font-mono text-xs text-muted truncate">{doc.fileName}</p>
                </div>

                {doc.summary && (
                  <p className="text-xs leading-relaxed text-body line-clamp-3">{doc.summary}</p>
                )}
              </div>

              <Link
                href={`/pdf/${doc.id}`}
                className="btn-secondary mt-5 inline-flex items-center justify-between px-4 py-2 text-xs"
              >
                <span>Open PDF Studio</span>
                <ArrowRight className="h-3.5 w-3.5" weight="bold" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
