import crypto from "node:crypto";
import { generateText } from "ai";
import { eq } from "drizzle-orm";
import { after, NextResponse } from "next/server";
import { extractText } from "unpdf";
import { z } from "zod";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { embedMissingChunks } from "@/lib/chunk-embeddings";
import { findDocumentByHash } from "@/lib/document-lookup";
import { MAX_PDF_BYTES, sha256Hex } from "@/lib/pdf-blob";
import { chunkDocumentPages } from "@/lib/rag";
import { getSessionUser } from "@/lib/session";
import { deletePdfBinary, readDirectUploadedPdf, uploadPdfBinary } from "@/lib/storage";

// Extracting and indexing a full textbook can take longer than the default limit.
export const maxDuration = 60;

interface ReceivedPdf {
  buffer: Buffer;
  fileName: string;
  fileSize: number;
  title: string;
  /** Already-stored location (direct Blob upload); null when the route still has to store it. */
  storedPath: string | null;
}

class UploadError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
  }
}

const directUploadSchema = z.object({
  blobUrl: z.url(),
  fileName: z.string().min(1),
  title: z.string().optional(),
});

function titleFor(customTitle: string | undefined, fileName: string): string {
  return customTitle?.trim() || fileName.replace(/\.pdf$/i, "");
}

/** Production: the browser already uploaded the PDF to Vercel Blob and sends its URL. */
async function receiveDirectUpload(req: Request, userId: string): Promise<ReceivedPdf> {
  const parsed = directUploadSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new UploadError("Invalid upload request");

  const { blobUrl, fileName, title } = parsed.data;
  const blob = await readDirectUploadedPdf(blobUrl, userId);
  if (!blob) throw new UploadError("Uploaded PDF could not be found", 404);

  return { buffer: blob.buffer, fileName, fileSize: blob.size, title: titleFor(title, fileName), storedPath: blobUrl };
}

/** Local development: the PDF arrives as multipart form data. */
async function receiveFormUpload(req: Request): Promise<ReceivedPdf> {
  const formData = await req.formData();
  const file = formData.get("file");

  if (!(file instanceof File)) throw new UploadError("No PDF file provided");
  if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
    throw new UploadError("Only PDF files are supported");
  }
  if (file.size > MAX_PDF_BYTES) throw new UploadError("File exceeds 15MB limit");

  return {
    buffer: Buffer.from(await file.arrayBuffer()),
    fileName: file.name,
    fileSize: file.size,
    title: titleFor(formData.get("title")?.toString(), file.name),
    storedPath: null,
  };
}

/** Replace the placeholder summary with an AI one. Runs after the response, so uploads don't wait on Groq. */
async function writeAiSummary(docId: string, title: string, previewText: string): Promise<void> {
  try {
    const fastModel = await getResolvedGroqModel("fast");
    const { text } = await generateText({
      model: fastModel,
      prompt: `Summarize this PDF document in 2 crisp sentences for a student's study index:\n\nTitle: ${title}\n\n${previewText}`,
    });
    if (text.trim()) {
      await db.update(schema.documents).set({ summary: text.trim() }).where(eq(schema.documents.id, docId));
    }
  } catch (err) {
    // The placeholder summary stays; log so failures show up in the function logs.
    console.error(`AI summary failed for document ${docId}:`, err);
  }
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // A directly uploaded blob that no document references yet; deleted if indexing fails.
  let orphanBlobPath: string | null = null;
  try {
    const isDirectUpload = req.headers.get("content-type")?.includes("application/json") ?? false;
    const pdf = isDirectUpload ? await receiveDirectUpload(req, user.id) : await receiveFormUpload(req);
    orphanBlobPath = pdf.storedPath;

    // Server-side repeat of the browser's pre-check, in case that request failed.
    const contentHash = await sha256Hex(pdf.buffer);
    const existing = await findDocumentByHash(user.id, contentHash);
    if (existing) {
      if (orphanBlobPath) await deletePdfBinary(orphanBlobPath);
      return NextResponse.json({ document: existing, duplicate: true });
    }

    const extracted = await extractText(new Uint8Array(pdf.buffer), { mergePages: false });
    const pages = extracted.text ?? [];
    const totalPages = Math.max(1, extracted.totalPages || pages.length);

    const docId = crypto.randomUUID();
    const chunksToInsert = chunkDocumentPages(pages).map((chunk) => ({
      ...chunk,
      id: crypto.randomUUID(),
      documentId: docId,
      userId: user.id,
    }));

    if (chunksToInsert.length === 0) {
      throw new UploadError("Could not extract selectable text from this PDF.", 422);
    }

    const filePath = pdf.storedPath ?? (await uploadPdfBinary({ userId: user.id, docId, buffer: pdf.buffer }));
    const summary = `${totalPages} pages · ${chunksToInsert.length} indexed passages.`;

    await db.insert(schema.documents).values({
      id: docId,
      userId: user.id,
      title: pdf.title,
      fileName: pdf.fileName,
      fileSize: pdf.fileSize,
      totalPages,
      filePath,
      summary,
      createdAt: new Date(),
    });
    orphanBlobPath = null;

    // Batches are independent, so send them concurrently instead of one round trip after another.
    const batches: (typeof chunksToInsert)[] = [];
    for (let i = 0; i < chunksToInsert.length; i += 250) {
      batches.push(chunksToInsert.slice(i, i + 250));
    }
    await Promise.all(batches.map((batch) => db.insert(schema.documentChunks).values(batch)));

    // Fingerprint the document only once every chunk is stored, so a half-indexed document
    // never becomes the copy that later re-uploads of this file redirect to.
    await db.update(schema.documents).set({ contentHash }).where(eq(schema.documents.id, docId));

    // Embeddings for hybrid search; until they land, chat reranks keyword candidates only.
    after(() => embedMissingChunks(docId).catch((err) => console.error("Embedding failed:", err)));

    if (isGroqConfigured()) {
      const previewText = chunksToInsert
        .slice(0, 4)
        .map((c) => c.content)
        .join("\n")
        .slice(0, 2500);
      after(() => writeAiSummary(docId, pdf.title, previewText));
    }

    return NextResponse.json({
      document: {
        id: docId,
        title: pdf.title,
        fileName: pdf.fileName,
        totalPages,
        summary,
        chunkCount: chunksToInsert.length,
      },
    });
  } catch (err) {
    if (orphanBlobPath) await deletePdfBinary(orphanBlobPath);
    if (err instanceof UploadError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("PDF upload error:", err);
    return NextResponse.json({ error: "Failed to process PDF" }, { status: 500 });
  }
}
