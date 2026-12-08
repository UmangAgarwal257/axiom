export interface ChunkCandidate {
  id: string;
  pageNumber: number;
  chunkIndex: number;
  content: string;
  keywords: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "into", "your", "what", "when",
  "where", "which", "how", "why", "are", "was", "were", "have", "has", "had", "not",
  "but", "can", "will", "about", "does", "explain", "tell", "page", "pdf", "document",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

export function chunkPageText(
  pageNumber: number,
  pageText: string,
  chunkSize = 850,
  overlap = 150
): Array<{ pageNumber: number; content: string; keywords: string }> {
  const clean = pageText.replace(/\s+/g, " ").trim();
  if (!clean) return [];

  if (clean.length <= chunkSize) {
    return [
      {
        pageNumber,
        content: clean,
        keywords: Array.from(new Set(tokenize(clean))).slice(0, 30).join(" "),
      },
    ];
  }

  const out: Array<{ pageNumber: number; content: string; keywords: string }> = [];
  let start = 0;
  while (start < clean.length) {
    const end = Math.min(clean.length, start + chunkSize);
    const slice = clean.slice(start, end).trim();
    if (slice.length > 0) {
      out.push({
        pageNumber,
        content: slice,
        keywords: Array.from(new Set(tokenize(slice))).slice(0, 30).join(" "),
      });
    }
    if (end >= clean.length) break;
    start = end - overlap;
  }
  return out;
}

/**
 * Lightweight BM25-inspired hybrid retrieval across page chunks.
 */
export function retrieveRelevantChunks(
  query: string,
  chunks: ChunkCandidate[],
  topK = 5
): Array<ChunkCandidate & { score: number }> {
  if (chunks.length === 0) return [];
  const qTokens = tokenize(query);
  if (qTokens.length === 0) {
    return chunks.slice(0, topK).map((c) => ({ ...c, score: 1 }));
  }

  // Document frequency across chunks
  const df = new Map<string, number>();
  for (const chunk of chunks) {
    const unique = new Set(tokenize(chunk.content));
    for (const term of qTokens) {
      if (unique.has(term)) df.set(term, (df.get(term) ?? 0) + 1);
    }
  }

  const avgLen =
    chunks.reduce((acc, c) => acc + c.content.length, 0) / Math.max(1, chunks.length);

  const scored = chunks.map((chunk) => {
    const lower = chunk.content.toLowerCase();
    const lenNorm = 0.75 + 0.25 * (chunk.content.length / Math.max(1, avgLen));
    let score = 0;

    for (const term of qTokens) {
      const idf = Math.log(1 + (chunks.length - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5));
      const occurrences = lower.split(term).length - 1;
      if (occurrences > 0) {
        score += idf * ((occurrences * 2.2) / (occurrences + 1.2 * lenNorm));
      }
    }

    // Bonus for exact phrase fragment match
    if (lower.includes(query.toLowerCase().trim())) {
      score += 3;
    }

    return { ...chunk, score };
  });

  scored.sort((a, b) => b.score - a.score || a.pageNumber - b.pageNumber);
  const nonZero = scored.filter((c) => c.score > 0);
  return (nonZero.length > 0 ? nonZero : scored).slice(0, topK);
}
