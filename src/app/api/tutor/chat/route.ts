import crypto from "node:crypto";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateText,
  Output,
  streamText,
  type UIMessage,
} from "ai";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { getSessionUser } from "@/lib/session";

export const maxDuration = 30;

function extractTextFromMessage(msg: UIMessage | undefined): string {
  if (!msg) return "";
  if (Array.isArray(msg.parts)) {
    return msg.parts
      .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
      .map((p) => p.text)
      .join("\n");
  }
  return "";
}

const ExtractionSchema = z.object({
  topic: z.string().nullable(),
  memory: z
    .object({
      content: z.string(),
      category: z.enum(["goal", "weakness", "preference", "concept"]),
    })
    .nullable(),
});

async function persistExchangeAndExtractMemory(params: {
  userId: string;
  threadId: string;
  userText: string;
  assistantText: string;
}) {
  const { userId, threadId, userText, assistantText } = params;
  const now = new Date();

  if (threadId) {
    const existingThread = await db
      .select({ id: schema.chatThreads.id, title: schema.chatThreads.title })
      .from(schema.chatThreads)
      .where(and(eq(schema.chatThreads.id, threadId), eq(schema.chatThreads.userId, userId)))
      .limit(1);

    if (existingThread[0]) {
      const nextTitle =
        existingThread[0].title === "New Study Session" && userText.length > 0
          ? userText.slice(0, 56) + (userText.length > 56 ? "..." : "")
          : existingThread[0].title;

      await db
        .update(schema.chatThreads)
        .set({ title: nextTitle, updatedAt: now })
        .where(eq(schema.chatThreads.id, threadId));

      await db.insert(schema.chatMessages).values([
        {
          id: crypto.randomUUID(),
          threadId,
          userId,
          role: "user",
          content: userText,
          metadataJson: "{}",
          createdAt: now,
        },
        {
          id: crypto.randomUUID(),
          threadId,
          userId,
          role: "assistant",
          content: assistantText,
          metadataJson: "{}",
          createdAt: new Date(now.getTime() + 10),
        },
      ]);
    }
  }

  if (!isGroqConfigured() || userText.trim().length < 8) return;

  try {
    const fastModel = await getResolvedGroqModel("fast");
    const { output } = await generateText({
      model: fastModel,
      output: Output.object({ schema: ExtractionSchema }),
      prompt: `Analyze this student tutoring turn. Extract (1) the primary academic topic if clear, and (2) at most ONE concise long-term memory worth remembering about this student's goal, weakness, preference, or mastered concept (or null if trivial).\n\nStudent: ${userText}\nTutor: ${assistantText.slice(0, 500)}`,
    });

    if (output?.memory?.content) {
      await db.insert(schema.userMemories).values({
        id: crypto.randomUUID(),
        userId,
        content: output.memory.content.slice(0, 240),
        category: output.memory.category,
        topic: output.topic ?? null,
        importance: 3,
        createdAt: new Date(),
      });
    }

    if (output?.topic) {
      const existingTopic = await db
        .select({ id: schema.topicMastery.id })
        .from(schema.topicMastery)
        .where(
          and(eq(schema.topicMastery.userId, userId), eq(schema.topicMastery.topic, output.topic))
        )
        .limit(1);

      if (existingTopic.length === 0) {
        await db.insert(schema.topicMastery).values({
          id: crypto.randomUUID(),
          userId,
          topic: output.topic,
          category: "Studied",
          masteryScore: 55,
          easinessFactor: 2.5,
          intervalDays: 1,
          repetitions: 0,
          nextReviewAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          prerequisitesJson: "[]",
          updatedAt: new Date(),
        });
      }
    }
  } catch (err) {
    console.warn("Background memory extraction skipped:", err);
  }
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = (await req.json()) as {
    messages?: UIMessage[];
    threadId?: string;
  };

  const messages = body.messages ?? [];
  const threadId = body.threadId ?? "";
  const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
  const userText = extractTextFromMessage(lastUserMessage);

  const [memories, topics] = await Promise.all([
    db
      .select()
      .from(schema.userMemories)
      .where(eq(schema.userMemories.userId, user.id))
      .orderBy(desc(schema.userMemories.createdAt))
      .limit(8),
    db
      .select()
      .from(schema.topicMastery)
      .where(eq(schema.topicMastery.userId, user.id)),
  ]);

  const weakTopics = topics
    .filter((t) => t.masteryScore < 65)
    .map((t) => `${t.topic} (${t.masteryScore}%)`);

  const memoryBlock =
    memories.length > 0
      ? memories.map((m) => `- [${m.category}] ${m.content}`).join("\n")
      : "- No saved memories yet.";

  if (!isGroqConfigured()) {
    const fallbackText =
      "GROQ_API_KEY is not configured in `.env.local`. Add `GROQ_API_KEY=gsk_...` and restart `pnpm dev` to stream live AI responses.";
    await persistExchangeAndExtractMemory({
      userId: user.id,
      threadId,
      userText,
      assistantText: fallbackText,
    });

    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        const textId = crypto.randomUUID();
        writer.write({ type: "text-start", id: textId });
        writer.write({ type: "text-delta", id: textId, delta: fallbackText });
        writer.write({ type: "text-end", id: textId });
      },
    });
    return createUIMessageStreamResponse({ stream });
  }

  const systemPrompt = `You are Axiom, a sharp, Socratic AI study tutor.
Your goal is deep conceptual mastery—give crisp intuition, concrete examples, and end with a quick check-for-understanding question when helpful.

Student Name: ${user.name}
Known Weak Topics: ${weakTopics.length > 0 ? weakTopics.join(", ") : "None flagged yet"}
Persistent Student Memories:
${memoryBlock}

Command guidance:
- If the user writes "/quiz <topic>", provide 3 crisp rapid-fire diagnostic questions on that topic and invite them to open the Interactive Quiz tab for SM-2 scoring.
- If the user writes "/resources <topic>", recommend 3 high-signal textbooks, docs, or seminal explainers and suggest saving them in Resource Curator.
- If the user writes "/plan <goal>", outline a concise milestone breakdown and invite them to generate a persistent plan in the Study Plan tab.
Keep formatting clean Markdown with clear section headings, properly punctuated short paragraphs, and concise bullet points (avoid cramped wide tables unless requested).`;

  const modelMessages = await convertToModelMessages(messages);
  const primaryModel = await getResolvedGroqModel("primary");

  const result = streamText({
    model: primaryModel,
    system: systemPrompt,
    messages: modelMessages,
    onFinish: async ({ text }) => {
      await persistExchangeAndExtractMemory({
        userId: user.id,
        threadId,
        userText,
        assistantText: text,
      });
    },
  });

  return result.toUIMessageStreamResponse();
}
