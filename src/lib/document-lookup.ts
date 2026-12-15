import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** The user's existing document with exactly these PDF bytes, if they uploaded it before. */
export async function findDocumentByHash(
  userId: string,
  contentHash: string
): Promise<{ id: string; title: string } | null> {
  const rows = await db
    .select({ id: schema.documents.id, title: schema.documents.title })
    .from(schema.documents)
    .where(and(eq(schema.documents.userId, userId), eq(schema.documents.contentHash, contentHash)))
    .limit(1);
  return rows[0] ?? null;
}
