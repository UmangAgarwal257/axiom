import crypto from "node:crypto";
import { generateText, Output } from "ai";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { getSessionUser } from "@/lib/session";
import { accuracyToQuality, calculateSM2 } from "@/lib/sm2";

const GenerateQuizSchema = z.object({
  topic: z.string().min(2).max(120),
  category: z.string().max(60).optional(),
});

const QuizQuestionSchema = z.object({
  questions: z
    .array(
      z.object({
        id: z.string(),
        question: z.string(),
        options: z.array(z.string()).length(4),
        correctIndex: z.number().int().min(0).max(3),
        explanation: z.string(),
      })
    )
    .min(3)
    .max(5),
});

const SubmitQuizSchema = z.object({
  topic: z.string().min(1),
  category: z.string().optional(),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(1),
  qualityOverride: z.number().int().min(0).max(5).optional(),
  questions: z.array(z.unknown()).optional(),
  answers: z.array(z.unknown()).optional(),
});

function buildFallbackQuestions(topic: string) {
  return [
    {
      id: "q1",
      question: `When reviewing "${topic}", which study strategy yields the highest long-term retention?`,
      options: [
        "Active recall paired with spaced repetition intervals",
        "Passive re-reading of highlighted summaries",
        "Cramming all problems in a single marathon block",
        "Memorizing terminology without testing edge cases",
      ],
      correctIndex: 0,
      explanation:
        "Active recall strengthens retrieval pathways, while spaced intervals consolidate memory before forgetting curves steepen.",
    },
    {
      id: "q2",
      question: `What is the primary diagnostic signal that you have genuinely mastered "${topic}"?`,
      options: [
        "Recognizing the definition when shown multiple choices",
        "Deriving core tradeoffs from first principles and solving unseen variants",
        "Reading the chapter twice without taking notes",
        "Finishing the lecture video at 2x speed",
      ],
      correctIndex: 1,
      explanation:
        "First-principles derivation and transfer to novel problems eliminate the illusion of competence.",
    },
    {
      id: "q3",
      question: `In SuperMemo SM-2, what happens when your recall quality on "${topic}" drops below 3?`,
      options: [
        "The review interval doubles automatically",
        "Repetitions reset to 0 and the next review is scheduled in 1 day",
        "The topic is archived permanently",
        "Easiness factor increases to 3.0",
      ],
      correctIndex: 1,
      explanation:
        "Low recall quality resets repetitions to 0 and schedules a 1-day review so weak concepts are reinforced immediately.",
    },
  ];
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = GenerateQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid topic" }, { status: 400 });
  }

  const { topic } = parsed.data;

  if (!isGroqConfigured()) {
    return NextResponse.json({
      topic,
      questions: buildFallbackQuestions(topic),
      source: "offline-fallback",
    });
  }

  try {
    const primaryModel = await getResolvedGroqModel("primary");
    const { output } = await generateText({
      model: primaryModel,
      output: Output.object({ schema: QuizQuestionSchema }),
      prompt: `Generate a rigorous 4-question multiple-choice diagnostic quiz on "${topic}" for a university/engineering student.
Each question must test conceptual understanding or practical tradeoffs (not trivial trivia), have exactly 4 plausible options, 1 correctIndex (0-3), and a concise 1-2 sentence explanation.`,
    });

    return NextResponse.json({
      topic,
      questions: output.questions,
      source: "groq",
    });
  } catch (err) {
    console.error("Quiz generation error:", err);
    return NextResponse.json({
      topic,
      questions: buildFallbackQuestions(topic),
      source: "fallback",
    });
  }
}

export async function PUT(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = SubmitQuizSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quiz submission" }, { status: 400 });
  }

  const { topic, category, score, totalQuestions, qualityOverride, questions, answers } =
    parsed.data;

  const accuracyPct = Math.round((score / totalQuestions) * 100);
  const quality = qualityOverride ?? accuracyToQuality(accuracyPct);
  const now = new Date();

  await db.insert(schema.quizAttempts).values({
    id: crypto.randomUUID(),
    userId: user.id,
    topic,
    score,
    totalQuestions,
    questionsJson: JSON.stringify(questions ?? []),
    answersJson: JSON.stringify(answers ?? []),
    createdAt: now,
  });

  const existing = await db
    .select()
    .from(schema.topicMastery)
    .where(and(eq(schema.topicMastery.userId, user.id), eq(schema.topicMastery.topic, topic)))
    .limit(1);

  const current = existing[0];
  const sm2 = calculateSM2({
    quality,
    repetitions: current?.repetitions ?? 0,
    intervalDays: current?.intervalDays ?? 1,
    easinessFactor: current?.easinessFactor ?? 2.5,
    now,
  });

  const nextMastery = Math.max(
    10,
    Math.min(100, (current?.masteryScore ?? accuracyPct) + sm2.masteryDelta)
  );

  if (current) {
    await db
      .update(schema.topicMastery)
      .set({
        masteryScore: nextMastery,
        easinessFactor: sm2.easinessFactor,
        intervalDays: sm2.intervalDays,
        repetitions: sm2.repetitions,
        nextReviewAt: sm2.nextReviewAt,
        lastReviewedAt: now,
        updatedAt: now,
      })
      .where(eq(schema.topicMastery.id, current.id));
  } else {
    await db.insert(schema.topicMastery).values({
      id: crypto.randomUUID(),
      userId: user.id,
      topic,
      category: category ?? "Core",
      masteryScore: nextMastery,
      easinessFactor: sm2.easinessFactor,
      intervalDays: sm2.intervalDays,
      repetitions: sm2.repetitions,
      nextReviewAt: sm2.nextReviewAt,
      lastReviewedAt: now,
      prerequisitesJson: "[]",
      updatedAt: now,
    });
  }

  await db.insert(schema.studySessions).values({
    id: crypto.randomUUID(),
    userId: user.id,
    topic,
    durationMinutes: 10,
    mode: "review",
    completedAt: now,
  });

  return NextResponse.json({
    ok: true,
    accuracyPct,
    quality,
    masteryScore: nextMastery,
    sm2,
  });
}
