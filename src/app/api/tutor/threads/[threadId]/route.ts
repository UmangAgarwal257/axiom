import { and, asc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

export async function GET(
  _req: Request,
  context: { params: Promise<{ threadId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { threadId } = await context.params;
  const thread = await db
    .select()
    .from(schema.chatThreads)
    .where(and(eq(schema.chatThreads.id, threadId), eq(schema.chatThreads.userId, user.id)))
    .limit(1);

  if (!thread[0]) {
    return NextResponse.json({ error: "Thread not found" }, { status: 404 });
  }

  const messages = await db
    .select()
    .from(schema.chatMessages)
    .where(
      and(eq(schema.chatMessages.threadId, threadId), eq(schema.chatMessages.userId, user.id))
    )
    .orderBy(asc(schema.chatMessages.createdAt));

  return NextResponse.json({ thread: thread[0], messages });
}
