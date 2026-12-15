import crypto from "node:crypto";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  type UIMessage,
} from "ai";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { after } from "next/server";
import { db, schema } from "@/db";
import { getResolvedGroqModel, isGroqConfigured } from "@/lib/ai";
import { embedMissingChunks, semanticChunkIds } from "@/lib/chunk-embeddings";
import { buildPdfAnswerSystemPrompt } from "@/lib/pdf-answer";
import { retrievePassages } from "@/lib/retrieval";
import { getSessionUser } from "@/lib/session";

// Leaves time for background embedding backfill (see embedMissingChunks) after the answer streams.
export const maxDuration = 60;

function extractUserText(msg: UIMessage | undefined): string {
  if (!msg || !Array.isArray(msg.parts)) return "";
  return msg.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text)
    .join("\n");
}

export async function POST(
  req: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const user = await getSessionUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const { documentId } = await context.params;
  const docs = await db
    .select()
    .from(schema.documents)
    .where(and(eq(schema.documents.id, documentId), eq(schema.documents.userId, user.id)))
    .limit(1);

  if (!docs[0]) {
    return new Response("Document not found", { status: 404 });
  }

  const body = (await req.json()) as { messages?: UIMessage[] };
  const messages = body.messages ?? [];
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const query = extractUserText(lastUser);

  const [chunks, semanticIds] = await Promise.all([
    db
      .select({
        id: schema.documentChunks.id,
        pageNumber: schema.documentChunks.pageNumber,
        chunkIndex: schema.documentChunks.chunkIndex,
        content: schema.documentChunks.content,
        keywords: schema.documentChunks.keywords,
        embedded: isNotNull(schema.documentChunks.embedding).mapWith(Boolean),
      })
      .from(schema.documentChunks)
      .where(
        and(
          eq(schema.documentChunks.documentId, documentId),
          eq(schema.documentChunks.userId, user.id)
        )
      )
      .orderBy(asc(schema.documentChunks.chunkIndex)),
    semanticChunkIds(documentId, user.id, query),
  ]);

  const topChunks = await retrievePassages(query, chunks, semanticIds, 5);

  // Documents uploaded before hybrid search, or during an embedding outage, heal in the background.
  if (chunks.some((c) => !c.embedded)) {
    after(() => embedMissingChunks(documentId).catch((err) => console.error("Embedding backfill failed:", err)));
  }
  const citations = topChunks.map((c) => ({
    pageNumber: c.pageNumber,
    snippet: c.content.slice(0, 180) + (c.content.length > 180 ? "..." : ""),
  }));

  if (!isGroqConfigured()) {
    const excerpt = topChunks[0]
      ? `Most relevant excerpt found on [p. ${topChunks[0].pageNumber}]:\n\n"${topChunks[0].content}"\n\n*(Add \`GROQ_API_KEY\` in \`.env.local\` for full synthesized RAG answers.)*`
      : "Add `GROQ_API_KEY` in `.env.local` to synthesize answers from this PDF.";

    const now = new Date();
    await db.insert(schema.pdfMessages).values([
      {
        id: crypto.randomUUID(),
        documentId,
        userId: user.id,
        role: "user",
        content: query,
        citationsJson: "[]",
        createdAt: now,
      },
      {
        id: crypto.randomUUID(),
        documentId,
        userId: user.id,
        role: "assistant",
        content: excerpt,
        citationsJson: JSON.stringify(citations),
        createdAt: new Date(now.getTime() + 10),
      },
    ]);

    const stream = createUIMessageStream({
      execute: ({ writer }) => {
        const textId = crypto.randomUUID();
        writer.write({ type: "text-start", id: textId });
        writer.write({ type: "text-delta", id: textId, delta: excerpt });
        writer.write({ type: "text-end", id: textId });
      },
    });
    return createUIMessageStreamResponse({ stream });
  }

  const systemPrompt = buildPdfAnswerSystemPrompt(docs[0].title, topChunks);

  const modelMessages = await convertToModelMessages(messages);
  const primaryModel = await getResolvedGroqModel("primary");

  const result = streamText({
    model: primaryModel,
    system: systemPrompt,
    messages: modelMessages,
    onFinish: async ({ text }) => {
      const now = new Date();
      await db.insert(schema.pdfMessages).values([
        {
          id: crypto.randomUUID(),
          documentId,
          userId: user.id,
          role: "user",
          content: query,
          citationsJson: "[]",
          createdAt: now,
        },
        {
          id: crypto.randomUUID(),
          documentId,
          userId: user.id,
          role: "assistant",
          content: text,
          citationsJson: JSON.stringify(citations),
          createdAt: new Date(now.getTime() + 10),
        },
      ]);
    },
  });

  return result.toUIMessageStreamResponse();
}
