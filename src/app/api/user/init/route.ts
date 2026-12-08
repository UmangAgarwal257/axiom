import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

export async function POST() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await db
    .select({ id: schema.reminderPreferences.id })
    .from(schema.reminderPreferences)
    .where(eq(schema.reminderPreferences.userId, user.id))
    .limit(1);

  if (existing.length === 0) {
    await db.insert(schema.reminderPreferences).values({
      id: crypto.randomUUID(),
      userId: user.id,
      email: user.email,
      dailyEnabled: true,
      dailyHour: 19,
      streakWarningEnabled: true,
      spacedRepetitionEnabled: true,
      weeklyDigestEnabled: true,
      timezone: "UTC",
      updatedAt: new Date(),
    });
  }

  return NextResponse.json({ ok: true });
}
