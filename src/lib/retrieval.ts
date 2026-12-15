import { HYBRID_CANDIDATES, hybridCandidates, retrieveRelevantChunks, type ChunkCandidate } from "@/lib/rag";
import { isRerankConfigured, rerankChunks } from "@/lib/rerank";

/**
 * The passages to answer a question from: keyword and semantic candidates, ordered by a
 * cross-encoder reranker. Degrades step by step instead of failing:
 *   - no embeddings yet (semanticIds empty): rerank the keyword candidates only;
 *   - reranker unconfigured or failing: plain BM25, the original retrieval.
 */
export async function retrievePassages(
  query: string,
  chunks: ChunkCandidate[],
  semanticIds: string[],
  topK = 5
): Promise<ChunkCandidate[]> {
  if (!isRerankConfigured() || !query.trim()) {
    return retrieveRelevantChunks(query, chunks, topK);
  }

  const candidates =
    semanticIds.length > 0
      ? hybridCandidates(query, chunks, semanticIds)
      : retrieveRelevantChunks(query, chunks, HYBRID_CANDIDATES);
  try {
    return await rerankChunks(query, candidates, topK);
  } catch (err) {
    console.error("Reranking failed; falling back to keyword search:", err);
    return retrieveRelevantChunks(query, chunks, topK);
  }
}
