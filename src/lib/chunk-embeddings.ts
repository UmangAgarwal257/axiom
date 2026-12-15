import { and, asc, cosineDistance, eq, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { embedPassages, embedQuery, isEmbeddingConfigured } from "@/lib/embeddings";
import { HYBRID_CANDIDATES } from "@/lib/rag";

const ROWS_PER_UPDATE = 50;
/** Chunks embedded and stored per step; progress is saved after each one. */
const CHUNKS_PER_SLICE = 128;
/**
 * A backfill runs inside one serverless invocation (at most 60 s), so a claim older than this
 * belongs to a run that has ended. It also spaces out retries while Workers AI is failing.
 */
const CLAIM_TTL_SECONDS = 120;

/**
 * Ids of the document's chunks closest in meaning to the query, best first (exact cosine
 * search with pgvector). Empty when embeddings are unavailable, so callers use keyword search.
 */
export async function semanticChunkIds(documentId: string, userId: string, query: string): Promise<string[]> {
  if (!isEmbeddingConfigured() || !query.trim()) return [];
  try {
    const queryEmbedding = await embedQuery(query);
    const rows = await db
      .select({ id: schema.documentChunks.id })
      .from(schema.documentChunks)
      .where(
        and(
          eq(schema.documentChunks.documentId, documentId),
          eq(schema.documentChunks.userId, userId),
          isNotNull(schema.documentChunks.embedding)
        )
      )
      .orderBy(cosineDistance(schema.documentChunks.embedding, queryEmbedding))
      .limit(HYBRID_CANDIDATES);
    return rows.map((r) => r.id);
  } catch (err) {
    console.error("Semantic search failed; falling back to keyword search:", err);
    return [];
  }
}

/**
 * Embed and store vectors for the document's chunks that have none yet: new uploads, documents
 * from before hybrid search, or chunks whose embedding failed earlier. Each slice is stored as
 * soon as it is embedded, so a run cut short by the function's time limit still keeps its
 * progress and the next run continues from there. Only one run per document at a time: the
 * upload and every chat question may ask for it, but just the first to claim it does the work.
 */
export async function embedMissingChunks(documentId: string): Promise<number> {
  if (!isEmbeddingConfigured()) return 0;

  const missing = await db
    .select({ id: schema.documentChunks.id, content: schema.documentChunks.content })
    .from(schema.documentChunks)
    .where(and(eq(schema.documentChunks.documentId, documentId), isNull(schema.documentChunks.embedding)))
    .orderBy(asc(schema.documentChunks.chunkIndex));
  if (missing.length === 0 || !(await claimBackfill(documentId))) return 0;

  for (let i = 0; i < missing.length; i += CHUNKS_PER_SLICE) {
    const slice = missing.slice(i, i + CHUNKS_PER_SLICE);
    const vectors = await embedPassages(slice.map((c) => c.content));
    await storeEmbeddings(slice.map((c, j) => ({ id: c.id, embedding: vectors[j]! })));
  }
  return missing.length;
}

/** Atomically claim the document's backfill; false if another run claimed it within the TTL. */
async function claimBackfill(documentId: string): Promise<boolean> {
  const claimed = await db
    .update(schema.documents)
    .set({ embeddingClaimedAt: sql`now()` })
    .where(
      and(
        eq(schema.documents.id, documentId),
        or(
          isNull(schema.documents.embeddingClaimedAt),
          lt(schema.documents.embeddingClaimedAt, sql`now() - make_interval(secs => ${CLAIM_TTL_SECONDS})`)
        )
      )
    )
    .returning({ id: schema.documents.id });
  return claimed.length > 0;
}

/** One bulk UPDATE ... FROM (VALUES ...) per batch of rows, instead of one statement per chunk. */
async function storeEmbeddings(rows: Array<{ id: string; embedding: number[] }>): Promise<void> {
  const batches: Array<typeof rows> = [];
  for (let i = 0; i < rows.length; i += ROWS_PER_UPDATE) batches.push(rows.slice(i, i + ROWS_PER_UPDATE));
  await Promise.all(
    batches.map((batch) => {
      const values = batch.map((r) => sql`(${r.id}, ${JSON.stringify(r.embedding)}::vector)`);
      return db.execute(sql`
        update ${schema.documentChunks} as c
        set embedding = v.embedding
        from (values ${sql.join(values, sql`, `)}) as v(id, embedding)
        where c.id = v.id`);
    })
  );
}
