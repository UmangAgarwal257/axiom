"use client";

import { ArrowRight, FileText, Trash, UploadSimple } from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface DocItem {
  id: string;
  title: string;
  fileName: string;
  fileSize: number;
  totalPages: number;
  summary: string | null;
  createdAt: string | Date;
}

export function PdfLibraryClient({ initialDocs }: { initialDocs: DocItem[] }) {
  const router = useRouter();
  const [docs, setDocs] = useState<DocItem[]>(initialDocs);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/pdf/upload", { method: "POST", body: form });
      const raw = await res.text();
      let data: { error?: string; document?: { id: string } } = {};
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {};
      } catch {
        // Non-JSON proxy/platform error (e.g. HTTP 413 payload limit)
      }
      if (res.status === 413) {
        throw new Error("File is too large for serverless upload (limit ~4.5 MB on Vercel Hobby).");
      }
      if (!res.ok || !data.document?.id) {
        throw new Error(data.error ?? "Upload failed.");
      }
      router.push(`/pdf/${data.document.id}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to index PDF.");
      setUploading(false);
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
          <span>{uploading ? "Indexing PDF..." : "Upload PDF"}</span>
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
