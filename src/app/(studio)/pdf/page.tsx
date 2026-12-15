import { desc, eq } from "drizzle-orm";
import { PdfLibraryClient } from "@/components/pdf/PdfLibraryClient";
import { db, schema } from "@/db";
import { requireSessionUser } from "@/lib/session";
import { getDirectUploadConfig } from "@/lib/storage";

export default async function PdfLibraryPage() {
  const user = await requireSessionUser();
  const docs = await db
    .select({
      id: schema.documents.id,
      title: schema.documents.title,
      fileName: schema.documents.fileName,
      fileSize: schema.documents.fileSize,
      totalPages: schema.documents.totalPages,
      summary: schema.documents.summary,
      createdAt: schema.documents.createdAt,
    })
    .from(schema.documents)
    .where(eq(schema.documents.userId, user.id))
    .orderBy(desc(schema.documents.createdAt));

  return <PdfLibraryClient initialDocs={docs} directUpload={getDirectUploadConfig(user.id)} />;
}
