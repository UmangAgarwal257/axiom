import crypto from "node:crypto";
import { generateText, Output } from "ai";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { getSessionUser } from "@/lib/session";

const GeneratePlanSchema = z.object({
  examName: z.string().min(2).max(120),
  targetDate: z.string().min(4),
  hoursPerDay: z.number().int().min(1).max(12).default(2),
  level: z.enum(["beginner", "intermediate", "advanced"]).default("intermediate"),
});

const PlanOutputSchema = z.object({
  title: z.string(),
  weeks: z
    .array(
      z.object({
        weekNumber: z.number().int().min(1),
        theme: z.string(),
        focusTopics: z.array(z.string()).min(1).max(4),
        tasks: z
          .array(
            z.object({
              id: z.string(),
              title: z.string(),
              completed: z.boolean(),
            })
          )
          .min(2)
          .max(5),
      })
    )
    .min(2)
    .max(6),
});

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const plans = await db
    .select()
    .from(schema.studyPlans)
    .where(eq(schema.studyPlans.userId, user.id))
    .orderBy(desc(schema.studyPlans.updatedAt));

  return NextResponse.json({ plans });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = GeneratePlanSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid study plan request" }, { status: 400 });
  }

  const { examName, targetDate, hoursPerDay, level } = parsed.data;
  let title = `${examName} — Study Roadmap`;
  let weeks = [
    {
      weekNumber: 1,
      theme: "Core Concepts & Baseline Diagnostic",
      focusTopics: [examName, "Foundations"],
      tasks: [
        { id: crypto.randomUUID(), title: `Audit syllabus & core terminology for ${examName}`, completed: false },
        { id: crypto.randomUUID(), title: "Complete 2 Pomodoro deep-focus blocks", completed: false },
        { id: crypto.randomUUID(), title: "Run baseline SM-2 quiz", completed: false },
      ],
    },
    {
      weekNumber: 2,
      theme: "Problem Solving & Spaced Recall",
      focusTopics: ["Edge Cases", "Practice Problems"],
      tasks: [
        { id: crypto.randomUUID(), title: "Summarize weak topics into structured notes", completed: false },
        { id: crypto.randomUUID(), title: "Clear all due SM-2 reviews above 80%", completed: false },
      ],
    },
  ];

  if (isGroqConfigured()) {
    try {
      const primaryModel = await getResolvedGroqModel("primary");
      const { output } = await generateText({
        model: primaryModel,
        output: Output.object({ schema: PlanOutputSchema }),
        prompt: `Create a practical, week-by-week exam study plan for:
Exam / Goal: ${examName}
Target Date: ${targetDate}
Budget: ${hoursPerDay} hours/day
Current Level: ${level}

Return 3 to 4 structured weeks with concrete, checkable tasks (all completed: false).`,
      });
      title = output.title;
      weeks = output.weeks.map((w) => ({
        ...w,
        tasks: w.tasks.map((t) => ({ ...t, id: crypto.randomUUID(), completed: false })),
      }));
    } catch (err) {
      console.warn("Study plan fallback used:", err);
    }
  }

  const now = new Date();
  const plan = {
    id: crypto.randomUUID(),
    userId: user.id,
    title,
    examName,
    targetDate,
    hoursPerDay,
    level,
    weeksJson: JSON.stringify(weeks),
    createdAt: now,
    updatedAt: now,
  };

  await db.insert(schema.studyPlans).values(plan);
  return NextResponse.json({ plan }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as {
    planId?: string;
    weeks?: unknown;
  };
  if (!body.planId || !Array.isArray(body.weeks)) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  await db
    .update(schema.studyPlans)
    .set({
      weeksJson: JSON.stringify(body.weeks),
      updatedAt: new Date(),
    })
    .where(and(eq(schema.studyPlans.id, body.planId), eq(schema.studyPlans.userId, user.id)));

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await db
    .delete(schema.studyPlans)
    .where(and(eq(schema.studyPlans.id, id), eq(schema.studyPlans.userId, user.id)));

  return NextResponse.json({ ok: true });
}
