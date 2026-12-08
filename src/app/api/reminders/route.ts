import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";
import { computeStudyStreak } from "@/lib/sm2";

const UpdatePrefsSchema = z.object({
  email: z.string().email(),
  dailyEnabled: z.boolean(),
  dailyHour: z.number().int().min(0).max(23),
  streakWarningEnabled: z.boolean(),
  spacedRepetitionEnabled: z.boolean(),
  weeklyDigestEnabled: z.boolean(),
  timezone: z.string().min(1).max(60),
});

export function renderDigestHtml(params: {
  name: string;
  streakDays: number;
  dueTopics: string[];
}) {
  const { name, streakDays, dueTopics } = params;
  const dueList =
    dueTopics.length > 0
      ? dueTopics.map((t) => `<li style="margin:6px 0;">${t}</li>`).join("")
      : "<li>All spaced-repetition reviews are caught up!</li>";

  return `
  <div style="font-family: -apple-system, BlinkMacSystemFont, sans-serif; background:#F5EFE6; color:#18181B; padding:32px; max-width:560px; margin:0 auto; border:2px solid #18181B; border-radius:14px;">
    <p style="display:inline-block; background:#FFD13B; border:2px solid #18181B; border-radius:999px; padding:2px 10px; font-size:11px; font-weight:700; margin:0 0 12px;">Axiom Scheduler</p>
    <h1 style="font-size:22px; margin:0 0 12px; font-weight:700; letter-spacing:-0.02em;">Daily Study Briefing for ${name}</h1>
    <p style="font-size:14px; color:#27272A; line-height:1.6;">
      Current study streak: <strong style="color:#18181B;">${streakDays} day(s)</strong>.
      Priority SM-2 reviews scheduled for today:
    </p>
    <ul style="font-size:14px; color:#18181B; padding-left:18px; margin:16px 0; font-weight:500;">
      ${dueList}
    </ul>
    <p style="font-size:11px; color:#52525B; border-top:2px solid #18181B; padding-top:14px; margin-top:20px; font-weight:600;">
      Axiom Cognitive Study Studio
    </p>
  </div>`;
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let rows = await db
    .select()
    .from(schema.reminderPreferences)
    .where(eq(schema.reminderPreferences.userId, user.id))
    .limit(1);

  if (!rows[0]) {
    const created = {
      id: crypto.randomUUID(),
      userId: user.id,
      email: user.email,
      dailyEnabled: true,
      dailyHour: 19,
      streakWarningEnabled: true,
      spacedRepetitionEnabled: true,
      weeklyDigestEnabled: true,
      timezone: "UTC",
      lastSentAt: null,
      updatedAt: new Date(),
    };
    await db.insert(schema.reminderPreferences).values(created);
    rows = [created];
  }

  return NextResponse.json({
    preferences: rows[0],
    resendConfigured: Boolean(process.env.RESEND_API_KEY),
  });
}

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = UpdatePrefsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid reminder preferences" }, { status: 400 });
  }

  await db
    .update(schema.reminderPreferences)
    .set({
      ...parsed.data,
      updatedAt: new Date(),
    })
    .where(eq(schema.reminderPreferences.userId, user.id));

  return NextResponse.json({ ok: true });
}

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [prefsRows, topics, sessions] = await Promise.all([
    db
      .select()
      .from(schema.reminderPreferences)
      .where(eq(schema.reminderPreferences.userId, user.id))
      .limit(1),
    db
      .select()
      .from(schema.topicMastery)
      .where(eq(schema.topicMastery.userId, user.id)),
    db
      .select()
      .from(schema.studySessions)
      .where(eq(schema.studySessions.userId, user.id)),
  ]);

  const toEmail = prefsRows[0]?.email ?? user.email;
  const dueTopics = topics
    .filter((t) => new Date(t.nextReviewAt).getTime() <= Date.now())
    .map((t) => `${t.topic} (${t.masteryScore}%)`);
  const streakDays = computeStudyStreak(sessions.map((s) => new Date(s.completedAt)));

  const html = renderDigestHtml({
    name: user.name,
    streakDays,
    dueTopics,
  });

  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({
      delivered: false,
      mode: "preview",
      message: "RESEND_API_KEY not set — showing rendered email preview below.",
      html,
    });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? "Axiom <onboarding@resend.dev>",
      to: toEmail,
      subject: `Axiom Study Briefing · ${dueTopics.length} SM-2 review(s) due`,
      html,
    });

    await db
      .update(schema.reminderPreferences)
      .set({ lastSentAt: new Date() })
      .where(eq(schema.reminderPreferences.userId, user.id));

    return NextResponse.json({
      delivered: true,
      mode: "resend",
      message: `Sent briefing email to ${toEmail}`,
      html,
    });
  } catch (err) {
    console.error("Resend error:", err);
    return NextResponse.json({
      delivered: false,
      mode: "error",
      message: "Resend call failed; check your RESEND_API_KEY and verified sender.",
      html,
    });
  }
}
