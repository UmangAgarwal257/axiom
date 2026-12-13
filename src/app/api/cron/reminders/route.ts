import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { db, schema } from "@/db";
import { renderDigestHtml } from "@/app/api/reminders/route";
import { computeStudyStreak } from "@/lib/sm2";

export async function GET(req: Request) {
  const authHeader = req.headers.get("authorization");
  const expected = process.env.CRON_SECRET;
  if (expected && authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allPrefs = await db.select().from(schema.reminderPreferences);
  const now = Date.now();
  const minCooldownMs = 20 * 60 * 60 * 1000;
  let processed = 0;

  for (const pref of allPrefs) {
    if (!pref.dailyEnabled) continue;
    if (pref.lastSentAt && now - new Date(pref.lastSentAt).getTime() < minCooldownMs) continue;

    const [users, topics, sessions] = await Promise.all([
      db.select().from(schema.user).where(eq(schema.user.id, pref.userId)).limit(1),
      db.select().from(schema.topicMastery).where(eq(schema.topicMastery.userId, pref.userId)),
      db.select().from(schema.studySessions).where(eq(schema.studySessions.userId, pref.userId)),
    ]);

    const u = users[0];
    if (!u) continue;

    const dueTopics = topics
      .filter((t) => new Date(t.nextReviewAt).getTime() <= Date.now())
      .map((t) => `${t.topic} (${t.masteryScore}%)`);
    const streakDays = computeStudyStreak(sessions.map((s) => new Date(s.completedAt)));

    if (process.env.RESEND_API_KEY) {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails
        .send({
          from: process.env.RESEND_FROM_EMAIL ?? "Axiom <onboarding@resend.dev>",
          to: pref.email,
          subject: `Axiom Daily Reminder · ${dueTopics.length} review(s) due`,
          html: renderDigestHtml({ name: u.name, streakDays, dueTopics }),
        })
        .catch(() => {});
    }

    await db
      .update(schema.reminderPreferences)
      .set({ lastSentAt: new Date() })
      .where(eq(schema.reminderPreferences.id, pref.id));
    processed += 1;
  }

  return NextResponse.json({ ok: true, processed, sentAt: new Date(now).toISOString() });
}
