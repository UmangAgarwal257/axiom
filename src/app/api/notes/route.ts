import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

const CreateNoteSchema = z.object({
  title: z.string().min(1).max(140),
  content: z.string().default(""),
  topic: z.string().max(80).default("General"),
  tags: z.array(z.string()).default([]),
});

const UpdateNoteSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(140).optional(),
  content: z.string().optional(),
  topic: z.string().max(80).optional(),
  pinned: z.boolean().optional(),
  tags: z.array(z.string()).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = await db
    .select()
    .from(schema.notes)
    .where(eq(schema.notes.userId, user.id))
    .orderBy(desc(schema.notes.pinned), desc(schema.notes.updatedAt));

  return NextResponse.json({ notes: rows });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = CreateNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid note payload" }, { status: 400 });
  }

  const now = new Date();
  const note = {
    id: crypto.randomUUID(),
    userId: user.id,
    title: parsed.data.title,
    content: parsed.data.content,
    topic: parsed.data.topic,
    tagsJson: JSON.stringify(parsed.data.tags),
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.notes).values(note);
  return NextResponse.json({ note }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = UpdateNoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid note update" }, { status: 400 });
  }

  const { id, title, content, topic, pinned, tags } = parsed.data;
  const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (title !== undefined) patch.title = title;
  if (content !== undefined) patch.content = content;
  if (topic !== undefined) patch.topic = topic;
  if (pinned !== undefined) patch.pinned = pinned;
  if (tags !== undefined) patch.tagsJson = JSON.stringify(tags);

  await db
    .update(schema.notes)
    .set(patch)
    .where(and(eq(schema.notes.id, id), eq(schema.notes.userId, user.id)));

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await db
    .delete(schema.notes)
    .where(and(eq(schema.notes.id, id), eq(schema.notes.userId, user.id)));

  return NextResponse.json({ ok: true });
}
