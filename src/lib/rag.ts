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

function snapToWordEnd(text: string, start: number, targetEnd: number): number {
  if (targetEnd >= text.length) return text.length;
  const lastSpace = text.lastIndexOf(" ", targetEnd);
  if (lastSpace > start + Math.floor((targetEnd - start) * 0.5)) {
    return lastSpace;
  }
  return targetEnd;
}

function snapToWordStart(text: string, minStart: number, candidateStart: number, maxStart: number): number {
  if (candidateStart <= minStart) return minStart;
  if (candidateStart > 0 && text[candidateStart - 1] === " ") return candidateStart;
  const nextSpace = text.indexOf(" ", candidateStart);
  if (nextSpace !== -1 && nextSpace + 1 < maxStart) {
    return nextSpace + 1;
  }
  const prevSpace = text.lastIndexOf(" ", candidateStart);
  if (prevSpace >= minStart) {
    return prevSpace + 1;
  }
  return candidateStart;
}

export function chunkPageText(
  pageNumber: number,
  pageText: string,
  chunkSize = 850,
  overlap = 150
): Array<{ pageNumber: number; content: string; keywords: string }> {
  const clean = pageText
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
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
    const rawEnd = Math.min(clean.length, start + chunkSize);
    const end = snapToWordEnd(clean, start, rawEnd);
    const slice = clean.slice(start, end).trim();
    if (slice.length > 0) {
      out.push({
        pageNumber,
        content: slice,
        keywords: Array.from(new Set(tokenize(slice))).slice(0, 30).join(" "),
      });
    }
    if (end >= clean.length) break;
    const rawNext = Math.max(start + 1, end - overlap);
    start = snapToWordStart(clean, start + 1, rawNext, end);
  }
  return out;
}

/**
 * Chunk every page of an extracted PDF, numbering chunks across the whole document.
 * `pages[i]` holds the text of page `i + 1`.
 */
export function chunkDocumentPages(
  pages: string[]
): Array<{ pageNumber: number; chunkIndex: number; content: string; keywords: string }> {
  return pages
    .flatMap((text, i) => chunkPageText(i + 1, text ?? ""))
    .map((chunk, chunkIndex) => ({ ...chunk, chunkIndex }));
}

/**
 * Reconstruct continuous page text by deduplicating overlapping chunk boundaries
 * left by sliding-window indexing.
 */
export function mergePageChunks(chunks: string[]): string {
  if (chunks.length === 0) return "";
  let merged = chunks[0] ?? "";

  for (let i = 1; i < chunks.length; i++) {
    const next = chunks[i] ?? "";
    if (!next) continue;

    const maxOverlap = Math.min(merged.length, next.length);
    let overlapLen = 0;
    for (let k = maxOverlap; k >= 16; k--) {
      if (merged.endsWith(next.slice(0, k))) {
        overlapLen = k;
        break;
      }
    }

    if (overlapLen > 0) {
      merged += next.slice(overlapLen);
    } else {
      merged = `${merged}\n\n${next}`;
    }
  }

  return merged;
}

export interface FormattedPdfParagraph {
  term?: string;
  text: string;
}

export interface FormattedPdfPage {
  runningHeader: string | null;
  entries: FormattedPdfParagraph[];
  paragraphs: string[];
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Turn dense single-block extracted PDF text into readable paragraphs/glossary entries
 * and separate running book/chapter headers and fused footnote numerals.
 */
export function formatPdfPageBlocks(rawText: string, docTitle?: string): FormattedPdfPage {
  let text = rawText.trim();
  if (!text) return { runningHeader: null, entries: [], paragraphs: [] };

  let runningHeader: string | null = null;
  let sectionTitle: string | null = null;

  // 1. Match `<docTitle> <optional section> <pageNumber> ...`
  const cleanTitle = docTitle?.replace(/\.pdf$/i, "").trim();
  if (cleanTitle && cleanTitle.length >= 4) {
    const titleRegex = new RegExp(
      `^(${escapeRegex(cleanTitle)})(?:\\s+([^\\n.!?]{2,80}?))?\\s+(\\d{1,4})\\s+(?=[A-Za-z“"'])`,
      "i"
    );
    const titleMatch = text.match(titleRegex);
    if (titleMatch) {
      sectionTitle = titleMatch[2]?.trim() || titleMatch[1].trim();
      runningHeader = sectionTitle;
      text = text.slice(titleMatch[0].length).trim();
    }
  }

  // 2. Fallback for renamed documents: common leading header patterns + page number
  if (!runningHeader) {
    const fallbackMatch = text.match(
      /^((?:[^\n.!?]{0,70}?\b(?:Chapter\s+\d+(?::[^\n.!?]{0,60})?|Glossary|Appendix(?:\s+[A-Z0-9]+(?::[^\n.!?]{0,50})?)?|Preface|Introduction|Bibliography|Index)))\s+(\d{1,4})\s+(?=[A-Za-z“"'])/i
    );
    if (fallbackMatch) {
      sectionTitle = fallbackMatch[1].trim();
      runningHeader = sectionTitle;
      text = text.slice(fallbackMatch[0].length).trim();
    }
  }

  // Clean fused PDF footnote numerals like "ROSCA.62 A program" -> "ROSCA. A program"
  text = text.replace(/([A-Za-z]{3,}\.)(\d{1,2})(?=\s+[A-Z])/g, "$1");

  // Detect glossary/term-definition pages (e.g. "... chapter. dust Sub-unit...")
  const glossaryMatches = text.match(/(?:^|[.!?]["”']?\s+)[a-z][a-z0-9() /-]{1,32}\s+[A-Z]/g) ?? [];
  const isGlossaryPage =
    Boolean(sectionTitle && /\bglossary\b/i.test(sectionTitle)) || glossaryMatches.length >= 3;

  if (isGlossaryPage) {
    const rawEntries = text
      .split(/(?<=[.!?]["”']?)\s+(?=[a-z][a-z0-9() /-]{1,32}\s+[A-Z])/)
      .map((item) => item.trim())
      .filter(Boolean);

    const entries: FormattedPdfParagraph[] = rawEntries.map((item) => {
      const termMatch = item.match(/^([a-z][a-z0-9() /-]{1,32})\s+([A-Z“"'][\s\S]+)$/);
      if (termMatch) {
        return { term: termMatch[1].trim(), text: termMatch[2].trim() };
      }
      return { text: item };
    });

    return {
      runningHeader,
      entries,
      paragraphs: entries.map((e) => (e.term ? `${e.term} — ${e.text}` : e.text)),
    };
  }

  const existingBlocks = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const paragraphs: string[] = [];
  for (const block of existingBlocks) {
    if (block.length <= 420) {
      paragraphs.push(block);
      continue;
    }

    const sentences = block.split(/(?<=[.!?]["”']?)\s+(?=[A-Z“"'])/);
    let current = "";
    let sentenceCount = 0;

    for (const sentence of sentences) {
      const next = current ? `${current} ${sentence}` : sentence;
      sentenceCount++;
      if (next.length >= 360 || sentenceCount >= 4) {
        paragraphs.push(next.trim());
        current = "";
        sentenceCount = 0;
      } else {
        current = next;
      }
    }

    if (current.trim()) {
      paragraphs.push(current.trim());
    }
  }

  return {
    runningHeader,
    entries: paragraphs.map((p) => ({ text: p })),
    paragraphs,
  };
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

/** How many chunks each ranking (keyword and semantic) contributes before fusion. */
export const HYBRID_CANDIDATES = 20;

/**
 * Candidates for reranking: the union of the keyword and semantic top lists. Each method
 * finds answers the other misses, so the reranker sees both instead of a fused compromise.
 */
export function hybridCandidates(
  query: string,
  chunks: ChunkCandidate[],
  semanticIds: string[]
): ChunkCandidate[] {
  const keyword = retrieveRelevantChunks(query, chunks, HYBRID_CANDIDATES);
  const byId = new Map(chunks.map((c) => [c.id, c]));
  const semantic = semanticIds
    .slice(0, HYBRID_CANDIDATES)
    .map((id) => byId.get(id))
    .filter((c): c is ChunkCandidate => c !== undefined);
  return [...new Map([...keyword, ...semantic].map((c) => [c.id, c])).values()];
}
