import { isEmbeddingConfigured } from "@/lib/embeddings";
import type { ChunkCandidate } from "@/lib/rag";

/**
 * Cross-encoder reranking on Cloudflare Workers AI: scores each passage against the question
 * directly, so the best passage wins whichever retrieval method found it.
 */
const RERANK_MODEL = "@cf/baai/bge-reranker-base";
// A student is waiting on this call; on timeout, retrieval falls back to keyword search.
const REQUEST_TIMEOUT_MS = 5_000;

/** Same Cloudflare credentials as embeddings. */
export const isRerankConfigured = isEmbeddingConfigured;

/** The `topK` candidates most relevant to the query, best first. Throws if the request fails. */
export async function rerankChunks<T extends Pick<ChunkCandidate, "content">>(
  query: string,
  candidates: T[],
  topK: number
): Promise<T[]> {
  if (candidates.length <= 1) return candidates.slice(0, topK);

  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${RERANK_MODEL}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN?.trim()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, contexts: candidates.map((c) => ({ text: c.content })) }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => null)) as {
    success?: boolean;
    result?: { response?: Array<{ id: number; score: number }> };
    errors?: Array<{ message?: string }>;
  } | null;

  const scores = body?.result?.response;
  if (!res.ok || !body?.success || !scores) {
    const reason = body?.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`;
    throw new Error(`Rerank request failed: ${reason}`);
  }

  return [...scores]
    .sort((a, b) => b.score - a.score)
    .map((s) => candidates[s.id])
    .filter((c): c is T => c !== undefined)
    .slice(0, topK);
}
