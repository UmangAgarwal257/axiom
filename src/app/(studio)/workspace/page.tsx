import crypto from "node:crypto";
import { asc, desc, eq } from "drizzle-orm";
import { WorkbenchClient } from "@/components/workbench/WorkbenchClient";
import { db, schema } from "@/db";
import { requireSessionUser } from "@/lib/session";
import { getWorkspaceContext } from "@/lib/studio-data";

export default async function WorkspacePage() {
  const user = await requireSessionUser();

  const [fetchedThreads, initialContext] = await Promise.all([
    db
      .select({
        id: schema.chatThreads.id,
        title: schema.chatThreads.title,
        topic: schema.chatThreads.topic,
        updatedAt: schema.chatThreads.updatedAt,
      })
      .from(schema.chatThreads)
      .where(eq(schema.chatThreads.userId, user.id))
      .orderBy(desc(schema.chatThreads.updatedAt)),
    getWorkspaceContext(user.id),
  ]);

  let threads = fetchedThreads;

  if (threads.length === 0) {
    const now = new Date();
    const initialThread = {
      id: crypto.randomUUID(),
      userId: user.id,
      title: "New Study Session",
      topic: null,
      createdAt: now,
      updatedAt: now,
    };
    await db.insert(schema.chatThreads).values(initialThread);
    threads = [initialThread];
  }

  const activeThreadId = threads[0].id;
  const rows = await db
    .select({
      id: schema.chatMessages.id,
      role: schema.chatMessages.role,
      content: schema.chatMessages.content,
    })
    .from(schema.chatMessages)
    .where(eq(schema.chatMessages.threadId, activeThreadId))
    .orderBy(asc(schema.chatMessages.createdAt));

  const initialMessages = rows.map((m) => ({
    id: m.id,
    role: m.role as "user" | "assistant",
    parts: [{ type: "text" as const, text: m.content }],
  }));

  return (
    <WorkbenchClient
      initialThreads={threads}
      initialMessages={initialMessages}
      initialThreadId={activeThreadId}
      initialContext={initialContext}
    />
  );
}
