/**
 * Text embeddings from Cloudflare Workers AI, whose free allowance renews daily.
 * Used for the semantic half of hybrid retrieval; callers fall back to keyword search
 * whenever this is unconfigured or a request fails.
 */

const EMBEDDING_MODEL = "@cf/qwen/qwen3-embedding-0.6b";
export const EMBEDDING_DIMENSIONS = 1024;

const TEXTS_PER_REQUEST = 32; // the model's documented maximum per request
const PARALLEL_REQUESTS = 4;
const PASSAGE_TIMEOUT_MS = 20_000; // background work: be patient
const QUERY_TIMEOUT_MS = 5_000; // a student is waiting: fall back to keyword search quickly

/** Qwen3 embeds queries with a task instruction and documents without one (asymmetric retrieval). */
const QUERY_INSTRUCTION = "Given a student's question, retrieve textbook passages that answer it";

export function isEmbeddingConfigured(): boolean {
  return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim());
}

type EmbeddingInput = { documents: string[] } | { queries: string[]; instruction: string };

async function embedBatch(input: EmbeddingInput, timeoutMs: number): Promise<number[][]> {
  const texts = "documents" in input ? input.documents : input.queries;
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${EMBEDDING_MODEL}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN?.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const body = (await res.json().catch(() => null)) as {
    success?: boolean;
    result?: { data?: number[][] };
    errors?: Array<{ message?: string }>;
  } | null;

  const vectors = body?.result?.data;
  if (!res.ok || !body?.success || vectors?.length !== texts.length) {
    const reason = body?.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
    throw new Error(`Embedding request failed: ${reason}`);
  }
  if (vectors.some((v) => v.length !== EMBEDDING_DIMENSIONS)) {
    throw new Error(`Expected ${EMBEDDING_DIMENSIONS}-dimension embeddings`);
  }
  return vectors;
}

/** Embed document passages, in order, a few batches at a time. */
export async function embedPassages(texts: string[]): Promise<number[][]> {
  const batches: string[][] = [];
  for (let i = 0; i < texts.length; i += TEXTS_PER_REQUEST) {
    batches.push(texts.slice(i, i + TEXTS_PER_REQUEST));
  }

  const vectors: number[][] = [];
  for (let i = 0; i < batches.length; i += PARALLEL_REQUESTS) {
    const results = await Promise.all(
      batches.slice(i, i + PARALLEL_REQUESTS).map((documents) => embedBatch({ documents }, PASSAGE_TIMEOUT_MS))
    );
    vectors.push(...results.flat());
  }
  return vectors;
}

export async function embedQuery(query: string): Promise<number[]> {
  const [vector] = await embedBatch({ queries: [query], instruction: QUERY_INSTRUCTION }, QUERY_TIMEOUT_MS);
  return vector!;
}
