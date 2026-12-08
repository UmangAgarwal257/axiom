import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const docs = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.userId, user.id))
    .orderBy(desc(schema.documents.createdAt));

  return NextResponse.json({ documents: docs });
}
