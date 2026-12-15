import crypto from "node:crypto";
import { tavily } from "@tavily/core";
import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db, schema } from "@/db";
import { getSessionUser } from "@/lib/session";

const CurateSchema = z.object({
  topic: z.string().min(2).max(120),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]).default("intermediate"),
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

  if (!process.env.TAVILY_API_KEY) {
    return NextResponse.json(
      { error: "Web search isn't configured. Add TAVILY_API_KEY to enable the Resource Curator." },
      { status: 503 }
    );
  }

  const { topic, difficulty } = parsed.data;
  let items: Array<{
    title: string;
    url: string;
    summary: string;
    resourceType: "article" | "video" | "paper";
    difficulty: "beginner" | "intermediate" | "advanced";
  }>;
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
      resourceType: r.url.includes("arxiv.org") ? "paper" : r.url.includes("youtube.com") ? "video" : "article",
      difficulty,
    }));
  } catch (err) {
    console.error("Tavily search failed:", err);
    return NextResponse.json({ error: "Web search failed. Please try again." }, { status: 502 });
  }

  if (items.length === 0) {
    return NextResponse.json({ error: `No resources found for "${topic}".` }, { status: 404 });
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
