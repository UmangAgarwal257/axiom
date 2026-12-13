import { generateText } from "ai";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { getSessionUser } from "@/lib/session";
import { getInsightsData } from "@/lib/studio-data";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const data = await getInsightsData(user.id);
  return NextResponse.json(data);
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
