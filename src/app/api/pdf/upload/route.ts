import crypto from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { generateText } from "ai";
import { NextResponse } from "next/server";
import { extractText } from "unpdf";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { chunkPageText } from "@/lib/rag";
import { getSessionUser } from "@/lib/session";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const customTitle = formData.get("title")?.toString().trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No PDF file provided" }, { status: 400 });
    }
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      return NextResponse.json({ error: "Only PDF files are supported" }, { status: 400 });
    }
    if (file.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: "File exceeds 15MB limit" }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const extracted = await extractText(new Uint8Array(buffer), { mergePages: false });
    const pages = extracted.text ?? [];
    const totalPages = Math.max(1, extracted.totalPages || pages.length);

    const chunksToInsert: Array<{
      id: string;
      documentId: string;
      userId: string;
      pageNumber: number;
      chunkIndex: number;
      content: string;
      keywords: string;
    }> = [];

    const docId = crypto.randomUUID();
    let chunkIndex = 0;
    for (let i = 0; i < pages.length; i++) {
      const pageChunks = chunkPageText(i + 1, pages[i] ?? "");
      for (const ch of pageChunks) {
        chunksToInsert.push({
          id: crypto.randomUUID(),
          documentId: docId,
          userId: user.id,
          pageNumber: ch.pageNumber,
          chunkIndex: chunkIndex++,
          content: ch.content,
          keywords: ch.keywords,
        });
      }
    }

    if (chunksToInsert.length === 0) {
      return NextResponse.json(
        { error: "Could not extract selectable text from this PDF." },
        { status: 422 }
      );
    }

    const uploadDir = path.join(process.cwd(), "uploads", user.id);
    await mkdir(uploadDir, { recursive: true });
    const filePath = path.join(uploadDir, `${docId}.pdf`);
    await writeFile(filePath, buffer);

    const title = customTitle || file.name.replace(/\.pdf$/i, "");
    let summary = `${totalPages} pages · ${chunksToInsert.length} indexed passages.`;

    if (isGroqConfigured()) {
      try {
        const previewText = chunksToInsert
          .slice(0, 4)
          .map((c) => c.content)
          .join("\n")
          .slice(0, 2500);
        const fastModel = await getResolvedGroqModel("fast");
        const { text } = await generateText({
          model: fastModel,
          prompt: `Summarize this PDF document in 2 crisp sentences for a student's study index:\n\nTitle: ${title}\n\n${previewText}`,
        });
        if (text.trim()) summary = text.trim();
      } catch {
        // Keep default summary
      }
    }

    await db.insert(schema.documents).values({
      id: docId,
      userId: user.id,
      title,
      fileName: file.name,
      fileSize: file.size,
      totalPages,
      filePath,
      summary,
      createdAt: new Date(),
    });

    await db.insert(schema.documentChunks).values(chunksToInsert);

    return NextResponse.json({
      document: {
        id: docId,
        title,
        fileName: file.name,
        totalPages,
        summary,
        chunkCount: chunksToInsert.length,
      },
    });
  } catch (err) {
    console.error("PDF upload error:", err);
    return NextResponse.json({ error: "Failed to process PDF" }, { status: 500 });
  }
}
