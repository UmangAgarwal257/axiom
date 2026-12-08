import crypto from "node:crypto";
import { tavily } from "@tavily/core";
import { generateText, Output } from "ai";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { getSessionUser } from "@/lib/session";

const CurateSchema = z.object({
  topic: z.string().min(2).max(120),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("intermediate"),
});

const CuratedListSchema = z.object({
  resources: z
    .array(
      z.object({
        title: z.string(),
        url: z.string(),
        summary: z.string(),
        resourceType: z.enum(["article", "video", "docs", "paper"]),
        difficulty: z.enum(["beginner", "intermediate", "advanced"]),
      })
    )
    .min(2)
    .max(5),
});

function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "web";
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const resources = await db
    .select()
    .from(schema.curatedResources)
    .where(eq(schema.curatedResources.userId, user.id))
    .orderBy(desc(schema.curatedResources.createdAt));

  return NextResponse.json({ resources });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = CurateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid topic" }, { status: 400 });
  }

  const { topic, difficulty } = parsed.data;
  let items: Array<{
    title: string;
    url: string;
    summary: string;
    resourceType: "article" | "video" | "docs" | "paper";
    difficulty: "beginner" | "intermediate" | "advanced";
  }> = [];

  if (process.env.TAVILY_API_KEY) {
    try {
      const client = tavily({ apiKey: process.env.TAVILY_API_KEY });
      const search = await client.search(`${topic} tutorial explanation documentation ${difficulty}`, {
        maxResults: 4,
        searchDepth: "basic",
      });
      items = (search.results ?? []).map((r) => ({
        title: r.title || topic,
        url: r.url,
        summary: (r.content ?? "").slice(0, 220),
        resourceType: r.url.includes("arxiv.org")
          ? "paper"
          : r.url.includes("youtube.com")
          ? "video"
          : "article",
        difficulty,
      }));
    } catch (err) {
      console.warn("Tavily search error:", err);
    }
  }

  if (items.length === 0 && isGroqConfigured()) {
    try {
      const primaryModel = await getResolvedGroqModel("primary");
      const { output } = await generateText({
        model: primaryModel,
        output: Output.object({ schema: CuratedListSchema }),
        prompt: `Recommend 4 high-quality, real educational resources (university lecture notes, official documentation, arXiv papers, or well-known explainers) for studying "${topic}" at a ${difficulty} level. Only include canonical, well-known URLs.`,
      });
      items = output.resources;
    } catch (err) {
      console.warn("Groq resource curation fallback:", err);
    }
  }

  if (items.length === 0) {
    items = [
      {
        title: `${topic} — Wikipedia Overview`,
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(topic.replace(/\s+/g, "_"))}`,
        summary: `Encyclopedic primer covering core definitions, history, and references for ${topic}.`,
        resourceType: "article",
        difficulty,
      },
      {
        title: `${topic} — arXiv Research Search`,
        url: `https://arxiv.org/search/?query=${encodeURIComponent(topic)}&searchtype=all`,
        summary: `Primary academic papers and survey preprints related to ${topic}.`,
        resourceType: "paper",
        difficulty,
      },
    ];
  }

  const now = new Date();
  const rows = items.map((item) => ({
    id: crypto.randomUUID(),
    userId: user.id,
    topic,
    title: item.title,
    url: item.url,
    summary: item.summary,
    resourceType: item.resourceType,
    difficulty: item.difficulty,
    sourceDomain: extractDomain(item.url),
    saved: true,
    createdAt: now,
  }));

  await db.insert(schema.curatedResources).values(rows);
  return NextResponse.json({ resources: rows }, { status: 201 });
}

export async function DELETE(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  await db
    .delete(schema.curatedResources)
    .where(and(eq(schema.curatedResources.id, id), eq(schema.curatedResources.userId, user.id)));

  return NextResponse.json({ ok: true });
}
