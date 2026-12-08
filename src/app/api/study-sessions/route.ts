import crypto from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";
import { computeStudyStreak } from "@/lib/sm2";

const LogSessionSchema = z.object({
  topic: z.string().min(1).max(120).default("Focused Study"),
  durationMinutes: z.number().int().min(1).max(240),
  mode: z.enum(["pomodoro", "review", "reading"]).default("pomodoro"),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const sessions = await db
    .select()
    .from(schema.studySessions)
    .where(eq(schema.studySessions.userId, user.id))
    .orderBy(desc(schema.studySessions.completedAt));

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayMinutes = sessions
    .filter((s) => new Date(s.completedAt).toISOString().slice(0, 10) === todayKey)
    .reduce((acc, s) => acc + s.durationMinutes, 0);

  const streakDays = computeStudyStreak(sessions.map((s) => new Date(s.completedAt)));

  return NextResponse.json({
    sessions: sessions.slice(0, 20),
    todayMinutes,
    totalMinutes: sessions.reduce((acc, s) => acc + s.durationMinutes, 0),
    streakDays,
  });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = LogSessionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid study session" }, { status: 400 });
  }

  const session = {
    id: crypto.randomUUID(),
    userId: user.id,
    topic: parsed.data.topic,
    durationMinutes: parsed.data.durationMinutes,
    mode: parsed.data.mode,
    completedAt: new Date(),
  };

  await db.insert(schema.studySessions).values(session);
  return NextResponse.json({ session }, { status: 201 });
}
