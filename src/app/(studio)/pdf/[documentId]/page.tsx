import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { PdfStudioClient } from "@/components/pdf/PdfStudioClient";
import { db, schema } from "@/db";
import { mergePageChunks } from "@/lib/rag";
import { requireSessionUser } from "@/lib/session";

export default async function PdfDocumentPage({
  params,
}: {
  params: Promise<{ documentId: string }>;
}) {
  const user = await requireSessionUser();
  const { documentId } = await params;

  const docs = await db
    .select()
    .from(schema.documents)
    .where(and(eq(schema.documents.id, documentId), eq(schema.documents.userId, user.id)))
    .limit(1);

  if (!docs[0]) notFound();

  const [chunks, history] = await Promise.all([
    db
      .select({
        pageNumber: schema.documentChunks.pageNumber,
        content: schema.documentChunks.content,
      })
      .from(schema.documentChunks)
      .where(
        and(
          eq(schema.documentChunks.documentId, documentId),
          eq(schema.documentChunks.userId, user.id)
        )
      )
      .orderBy(asc(schema.documentChunks.chunkIndex)),
    db
      .select({
        id: schema.pdfMessages.id,
        role: schema.pdfMessages.role,
        content: schema.pdfMessages.content,
      })
      .from(schema.pdfMessages)
      .where(
        and(
          eq(schema.pdfMessages.documentId, documentId),
          eq(schema.pdfMessages.userId, user.id)
        )
      )
      .orderBy(asc(schema.pdfMessages.createdAt)),
  ]);

  const pageMap = new Map<number, string[]>();
  for (const ch of chunks) {
    const arr = pageMap.get(ch.pageNumber) ?? [];
    arr.push(ch.content);
    pageMap.set(ch.pageNumber, arr);
  }

  const pages = Array.from(pageMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([pageNumber, texts]) => ({
      pageNumber,
      text: mergePageChunks(texts),
    }));

  const initialMessages = history.map((m) => ({
    id: m.id,
    role: m.role as "user" | "assistant",
    parts: [{ type: "text" as const, text: m.content }],
  }));

  return (
    <PdfStudioClient
      document={docs[0]}
      hasBinaryFile={!docs[0].filePath.startsWith("sample://")}
      pages={pages}
      initialMessages={initialMessages}
    />
  );
}
