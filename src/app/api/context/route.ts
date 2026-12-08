import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";
import { computeReadinessScore, computeStudyStreak } from "@/lib/sm2";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [topics, sessions, memories, plans, docs, resources] = await Promise.all([
    db
      .select()
      .from(schema.topicMastery)
      .where(eq(schema.topicMastery.userId, user.id))
      .orderBy(schema.topicMastery.masteryScore),
    db
      .select()
      .from(schema.studySessions)
      .where(eq(schema.studySessions.userId, user.id))
      .orderBy(desc(schema.studySessions.completedAt)),
    db
      .select()
      .from(schema.userMemories)
      .where(eq(schema.userMemories.userId, user.id))
      .orderBy(desc(schema.userMemories.createdAt))
      .limit(8),
    db
      .select()
      .from(schema.studyPlans)
      .where(eq(schema.studyPlans.userId, user.id))
      .orderBy(desc(schema.studyPlans.updatedAt))
      .limit(1),
    db
      .select({
        id: schema.documents.id,
        title: schema.documents.title,
        totalPages: schema.documents.totalPages,
        createdAt: schema.documents.createdAt,
      })
      .from(schema.documents)
      .where(eq(schema.documents.userId, user.id))
      .orderBy(desc(schema.documents.createdAt)),
    db
      .select()
      .from(schema.curatedResources)
      .where(eq(schema.curatedResources.userId, user.id))
      .orderBy(desc(schema.curatedResources.createdAt))
      .limit(5),
  ]);

  const now = Date.now();
  const dueTopics = topics.filter((t) => new Date(t.nextReviewAt).getTime() <= now);
  const weakTopics = topics.filter((t) => t.masteryScore < 65).slice(0, 4);
  const streakDays = computeStudyStreak(sessions.map((s) => new Date(s.completedAt)));
  const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const readiness = computeReadinessScore({
    masteryScores: topics.map((t) => t.masteryScore),
    overdueCount: dueTopics.length,
    streakDays,
  });

  let activePlanProgress: { title: string; completed: number; total: number } | null = null;
  if (plans[0]) {
    try {
      const weeks = JSON.parse(plans[0].weeksJson) as Array<{
        tasks?: Array<{ completed?: boolean }>;
      }>;
      const tasks = weeks.flatMap((w) => w.tasks ?? []);
      activePlanProgress = {
        title: plans[0].title,
        completed: tasks.filter((t) => t.completed).length,
        total: tasks.length,
      };
    } catch {
      activePlanProgress = { title: plans[0].title, completed: 0, total: 0 };
    }
  }

  return NextResponse.json({
    streakDays,
    totalMinutes,
    readiness,
    dueCount: dueTopics.length,
    dueTopics,
    weakTopics,
    topics,
    memories,
    activePlanProgress,
    documents: docs,
    recentResources: resources,
  });
}
