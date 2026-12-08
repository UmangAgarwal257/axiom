import { unlink } from "node:fs/promises";
import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

export async function GET(
  _req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { documentId } = await context.params;
  const docs = await db
    .select()
    .from(schema.documents)
    .where(and(eq(schema.documents.id, documentId), eq(schema.documents.userId, user.id)))
    .limit(1);

  if (!docs[0]) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const [chunks, history] = await Promise.all([
    db
      .select()
      .from(schema.documentChunks)
      .where(
        and(
          eq(schema.documentChunks.documentId, documentId),
          eq(schema.documentChunks.userId, user.id)
        )
      )
      .orderBy(asc(schema.documentChunks.chunkIndex)),
    db
      .select()
      .from(schema.pdfMessages)
      .where(
        and(
          eq(schema.pdfMessages.documentId, documentId),
          eq(schema.pdfMessages.userId, user.id)
        )
      )
      .orderBy(asc(schema.pdfMessages.createdAt)),
  ]);

  // Group chunks into page text blocks for reliable built-in reader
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
      text: texts.join("\n\n"),
    }));

  return NextResponse.json({
    document: docs[0],
    hasBinaryFile: !docs[0].filePath.startsWith("sample://"),
    pages,
    history,
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { documentId } = await context.params;
  const docs = await db
    .select()
    .from(schema.documents)
    .where(and(eq(schema.documents.id, documentId), eq(schema.documents.userId, user.id)))
    .limit(1);

  if (!docs[0]) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  if (!docs[0].filePath.startsWith("sample://")) {
    await unlink(docs[0].filePath).catch(() => {});
  }

  await db
    .delete(schema.documents)
    .where(and(eq(schema.documents.id, documentId), eq(schema.documents.userId, user.id)));

  return NextResponse.json({ ok: true });
}
