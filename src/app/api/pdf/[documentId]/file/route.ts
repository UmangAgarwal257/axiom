import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";
import { readPdfBinary } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { documentId } = await context.params;
  const docs = await db
    .select()
    .from(schema.documents)
    .where(and(eq(schema.documents.id, documentId), eq(schema.documents.userId, user.id)))
    .limit(1);

  if (!docs[0] || docs[0].filePath.startsWith("sample://")) {
    return new Response("PDF binary not available", { status: 404 });
  }

  const data = await readPdfBinary(docs[0].filePath);
  if (!data) {
    return new Response("File missing in storage", { status: 404 });
  }

  const safeFileName = docs[0].fileName.replace(/["\r\n\\]/g, "_");
  return new Response(data as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeFileName}"`,
    },
  });
}
