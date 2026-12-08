import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

const CreateThreadSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  topic: z.string().max(80).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const threads = await db
    .select()
    .from(schema.chatThreads)
    .where(eq(schema.chatThreads.userId, user.id))
    .orderBy(desc(schema.chatThreads.updatedAt));

  return NextResponse.json({ threads });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = CreateThreadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid thread payload" }, { status: 400 });
  }

  const now = new Date();
  const thread = {
    id: crypto.randomUUID(),
    userId: user.id,
    title: parsed.data.title ?? "New Study Session",
    topic: parsed.data.topic ?? null,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.chatThreads).values(thread);
  return NextResponse.json({ thread }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const threadId = searchParams.get("id");
  if (!threadId) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await db
    .delete(schema.chatThreads)
    .where(and(eq(schema.chatThreads.id, threadId), eq(schema.chatThreads.userId, user.id)));

  return NextResponse.json({ ok: true });
}
