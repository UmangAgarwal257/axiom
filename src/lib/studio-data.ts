import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { computeReadinessScore, computeStudyStreak } from "@/lib/sm2";

export async function getWorkspaceContext(userId: string) {
  const [topics, sessions, memories, plans, docs, resources] = await Promise.all([
    db
      .select({
        id: schema.topicMastery.id,
        topic: schema.topicMastery.topic,
        masteryScore: schema.topicMastery.masteryScore,
        nextReviewAt: schema.topicMastery.nextReviewAt,
      })
      .from(schema.topicMastery)
      .where(eq(schema.topicMastery.userId, userId))
      .orderBy(schema.topicMastery.masteryScore),
    db
      .select({
        durationMinutes: schema.studySessions.durationMinutes,
        completedAt: schema.studySessions.completedAt,
      })
      .from(schema.studySessions)
      .where(eq(schema.studySessions.userId, userId))
      .orderBy(desc(schema.studySessions.completedAt)),
    db
      .select({
        id: schema.userMemories.id,
        content: schema.userMemories.content,
        category: schema.userMemories.category,
      })
      .from(schema.userMemories)
      .where(eq(schema.userMemories.userId, userId))
      .orderBy(desc(schema.userMemories.createdAt))
      .limit(8),
    db
      .select({
        title: schema.studyPlans.title,
        weeksJson: schema.studyPlans.weeksJson,
      })
      .from(schema.studyPlans)
      .where(eq(schema.studyPlans.userId, userId))
      .orderBy(desc(schema.studyPlans.updatedAt))
      .limit(1),
    db
      .select({
        id: schema.documents.id,
        title: schema.documents.title,
        totalPages: schema.documents.totalPages,
      })
      .from(schema.documents)
      .where(eq(schema.documents.userId, userId))
      .orderBy(desc(schema.documents.createdAt)),
    db
      .select({
        id: schema.curatedResources.id,
        title: schema.curatedResources.title,
        url: schema.curatedResources.url,
        topic: schema.curatedResources.topic,
        resourceType: schema.curatedResources.resourceType,
      })
      .from(schema.curatedResources)
      .where(eq(schema.curatedResources.userId, userId))
      .orderBy(desc(schema.curatedResources.createdAt))
      .limit(5),
  ]);

  const now = Date.now();
  const dueTopics = topics.filter((t) => new Date(t.nextReviewAt).getTime() <= now);
  const weakTopics = topics
    .filter((t) => t.masteryScore < 65)
    .slice(0, 4)
    .map((t) => ({ id: t.id, topic: t.topic, masteryScore: t.masteryScore }));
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

  return {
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
  };
}

export async function getInsightsData(userId: string) {
  const [topics, sessions, quizzes] = await Promise.all([
    db
      .select()
      .from(schema.topicMastery)
      .where(eq(schema.topicMastery.userId, userId)),
    db
      .select({
        durationMinutes: schema.studySessions.durationMinutes,
        completedAt: schema.studySessions.completedAt,
      })
      .from(schema.studySessions)
      .where(eq(schema.studySessions.userId, userId))
      .orderBy(desc(schema.studySessions.completedAt)),
    db
      .select({
        id: schema.quizAttempts.id,
        topic: schema.quizAttempts.topic,
        score: schema.quizAttempts.score,
        totalQuestions: schema.quizAttempts.totalQuestions,
        createdAt: schema.quizAttempts.createdAt,
      })
      .from(schema.quizAttempts)
      .where(eq(schema.quizAttempts.userId, userId))
      .orderBy(desc(schema.quizAttempts.createdAt)),
  ]);

  const now = new Date();
  const streakDays = computeStudyStreak(
    sessions.map((s) => new Date(s.completedAt)),
    now
  );
  const dueReviews = topics
    .filter((t) => new Date(t.nextReviewAt).getTime() <= now.getTime() + 24 * 60 * 60 * 1000)
    .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime())
    .map((t) => ({
      id: t.id,
      topic: t.topic,
      category: t.category,
      masteryScore: t.masteryScore,
      intervalDays: t.intervalDays,
      nextReviewAt: new Date(t.nextReviewAt).toISOString(),
    }));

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

  const radarData = topics.slice(0, 7).map((t) => ({
    topic: t.topic.length > 18 ? `${t.topic.slice(0, 16)}…` : t.topic,
    fullTopic: t.topic,
    mastery: t.masteryScore,
    target: 85,
  }));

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
    .sort((a, b) => a.masteryScore - b.masteryScore)
    .map((t) => ({
      id: t.id,
      topic: t.topic,
      category: t.category,
      masteryScore: t.masteryScore,
      intervalDays: t.intervalDays,
      nextReviewAt: new Date(t.nextReviewAt).toISOString(),
    }));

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
      nextReviewAt: new Date(t.nextReviewAt).toISOString(),
      prerequisites,
    };
  });

  return {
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
  };
}
