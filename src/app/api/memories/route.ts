import crypto from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

const CreateMemorySchema = z.object({
  content: z.string().min(3).max(400),
  category: z.enum(["goal", "weakness", "preference", "concept"]).default("concept"),
  topic: z.string().max(80).optional(),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const memories = await db
    .select()
    .from(schema.userMemories)
    .where(eq(schema.userMemories.userId, user.id))
    .orderBy(desc(schema.userMemories.createdAt));

  return NextResponse.json({ memories });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = CreateMemorySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid memory" }, { status: 400 });
  }

  const memory = {
    id: crypto.randomUUID(),
    userId: user.id,
    content: parsed.data.content,
    category: parsed.data.category,
    topic: parsed.data.topic ?? null,
    importance: 4,
    createdAt: new Date(),
  };

  await db.insert(schema.userMemories).values(memory);
  return NextResponse.json({ memory }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await db
    .delete(schema.userMemories)
    .where(and(eq(schema.userMemories.id, id), eq(schema.userMemories.userId, user.id)));

  return NextResponse.json({ ok: true });
}
