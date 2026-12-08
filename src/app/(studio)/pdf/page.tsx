import { desc, eq } from "drizzle-orm";
import { PdfLibraryClient } from "@/components/pdf/PdfLibraryClient";
import { db, schema } from "@/db";
import { requireSessionUser } from "@/lib/session";

export default async function PdfLibraryPage() {
  const user = await requireSessionUser();
  const docs = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.userId, user.id))
    .orderBy(desc(schema.documents.createdAt));

  return <PdfLibraryClient initialDocs={docs} />;
}
