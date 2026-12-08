import { generateText } from "ai";
import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { getSessionUser } from "@/lib/session";
import { computeReadinessScore, computeStudyStreak } from "@/lib/sm2";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [topics, sessions, quizzes] = await Promise.all([
    db
      .select()
      .from(schema.topicMastery)
      .where(eq(schema.topicMastery.userId, user.id)),
    db
      .select()
      .from(schema.studySessions)
      .where(eq(schema.studySessions.userId, user.id))
      .orderBy(desc(schema.studySessions.completedAt)),
    db
      .select()
      .from(schema.quizAttempts)
      .where(eq(schema.quizAttempts.userId, user.id))
      .orderBy(desc(schema.quizAttempts.createdAt)),
  ]);

  const now = new Date();
  const streakDays = computeStudyStreak(sessions.map((s) => new Date(s.completedAt)), now);
  const dueReviews = topics
    .filter((t) => new Date(t.nextReviewAt).getTime() <= now.getTime() + 24 * 60 * 60 * 1000)
    .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());

  const overdueCount = topics.filter(
    (t) => new Date(t.nextReviewAt).getTime() < now.getTime()
  ).length;

  const readinessScore = computeReadinessScore({
    masteryScores: topics.map((t) => t.masteryScore),
    overdueCount,
    streakDays,
  });

  const avgQuizPct =
    quizzes.length > 0
      ? Math.round(
          (quizzes.reduce((acc, q) => acc + q.score / Math.max(1, q.totalQuestions), 0) /
            quizzes.length) *
            100
        )
      : 0;

  // Radar data (up to 7 topics)
  const radarData = topics.slice(0, 7).map((t) => ({
    topic: t.topic.length > 18 ? `${t.topic.slice(0, 16)}…` : t.topic,
    fullTopic: t.topic,
    mastery: t.masteryScore,
    target: 85,
  }));

  // 56-day heatmap
  const dayMinutes = new Map<string, number>();
  for (const s of sessions) {
    const key = new Date(s.completedAt).toISOString().slice(0, 10);
    dayMinutes.set(key, (dayMinutes.get(key) ?? 0) + s.durationMinutes);
  }
  const heatmap: Array<{ date: string; minutes: number }> = [];
  for (let i = 55; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    heatmap.push({ date: key, minutes: dayMinutes.get(key) ?? 0 });
  }

  // 6-week velocity
  const velocity: Array<{ week: string; minutes: number; quizzes: number }> = [];
  for (let w = 5; w >= 0; w--) {
    const weekEnd = now.getTime() - w * 7 * 24 * 60 * 60 * 1000;
    const weekStart = weekEnd - 7 * 24 * 60 * 60 * 1000;
    const mins = sessions
      .filter((s) => {
        const ts = new Date(s.completedAt).getTime();
        return ts >= weekStart && ts < weekEnd;
      })
      .reduce((acc, s) => acc + s.durationMinutes, 0);
    const qCount = quizzes.filter((q) => {
      const ts = new Date(q.createdAt).getTime();
      return ts >= weekStart && ts < weekEnd;
    }).length;
    velocity.push({
      week: w === 0 ? "This wk" : `-${w}w`,
      minutes: mins,
      quizzes: qCount,
    });
  }

  const weakSpots = [...topics]
    .filter((t) => t.masteryScore < 70 || new Date(t.nextReviewAt).getTime() <= now.getTime())
    .sort((a, b) => a.masteryScore - b.masteryScore);

  const nodes = topics.map((t) => {
    let prerequisites: string[] = [];
    try {
      prerequisites = JSON.parse(t.prerequisitesJson) as string[];
    } catch {
      prerequisites = [];
    }
    return {
      id: t.id,
      topic: t.topic,
      category: t.category,
      masteryScore: t.masteryScore,
      intervalDays: t.intervalDays,
      easinessFactor: t.easinessFactor,
      repetitions: t.repetitions,
      nextReviewAt: t.nextReviewAt,
      prerequisites,
    };
  });

  return NextResponse.json({
    readinessScore,
    streakDays,
    totalMinutes: sessions.reduce((a, b) => a + b.durationMinutes, 0),
    avgQuizPct,
    dueReviews,
    radarData,
    heatmap,
    velocity,
    weakSpots,
    nodes,
    recentQuizzes: quizzes.slice(0, 6),
  });
}

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const topics = await db
    .select()
    .from(schema.topicMastery)
    .where(eq(schema.topicMastery.userId, user.id));

  const weak = topics.filter((t) => t.masteryScore < 65).map((t) => `${t.topic} (${t.masteryScore}%)`);
  const due = topics
    .filter((t) => new Date(t.nextReviewAt).getTime() <= Date.now())
    .map((t) => t.topic);

  if (!isGroqConfigured()) {
    return NextResponse.json({
      recommendation:
        weak.length > 0
          ? `Prioritize ${weak[0]} first using an active-recall quiz, then clear ${due.length} due SM-2 review(s) before starting new material.`
          : "All tracked topics are above 65% mastery. Maintain your streak with one 25-minute Pomodoro sprint and complete any due SM-2 reviews.",
    });
  }

  try {
    const fastModel = await getResolvedGroqModel("fast");
    const { text } = await generateText({
      model: fastModel,
      prompt: `As an Analyst Agent for a student's learning telemetry, give 2 crisp, actionable sentences of study advice based on:
Weak topics (<65%): ${weak.join(", ") || "None"}
SM-2 Due reviews: ${due.join(", ") || "None"}
Total topics tracked: ${topics.length}`,
    });
    return NextResponse.json({ recommendation: text.trim() });
  } catch {
    return NextResponse.json({
      recommendation: "Focus on your lowest-mastery overdue topic first, then run a quick SM-2 quiz.",
    });
  }
}
