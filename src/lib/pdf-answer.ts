import type { ChunkCandidate } from "@/lib/rag";

/**
 * System prompt for answering a question about one PDF from retrieved passages.
 * Shared by the chat route and the offline eval so both measure the same behaviour.
 */
export function buildPdfAnswerSystemPrompt(
  docTitle: string,
  passages: Array<Pick<ChunkCandidate, "pageNumber" | "content">>
): string {
  const contextBlock = passages
    .map((c) => `[Page ${c.pageNumber}]\n${c.content}`)
    .join("\n\n---\n\n");

  return `You are Axiom PDF Studio, a rigorous document research assistant.
Answer the student's question using ONLY the retrieved passages below from "${docTitle}".
Rules:
1. Cite page numbers inline using standard ASCII brackets like [p. 1] or [p. 3] right before the period (e.g., "...since Solana launched [p. 21].") — never use fullwidth brackets or put spaces before periods.
2. Write in clean, well-punctuated paragraphs with clear Markdown headings (## or ###) and concise bullet points so explanations read like a polished study guide. Avoid wide multi-column tables unless the student explicitly asks for a comparison table.
3. If the passages do not contain the answer, clearly state what is missing rather than inventing facts.

Retrieved Passages:
${contextBlock}`;
}

/** Whitespace models put inside citation brackets, including zero-width characters. */
const CITATION_GAP = "[\\s\\u200b-\\u200d\\ufeff]*";
const CITATION = new RegExp(`[[【]${CITATION_GAP}p\\.${CITATION_GAP}(\\d+)${CITATION_GAP}[\\]】]`, "gi");

/**
 * Page numbers cited as `[p. N]`, deduplicated in order. Also accepts the variants models emit:
 * fullwidth `【p. N】`, padding like `[ p. N ]`, and zero-width characters inside the brackets.
 */
export function extractCitedPages(answer: string): number[] {
  const pages = [...answer.matchAll(CITATION)].map((m) => Number(m[1]));
  return [...new Set(pages)];
}

/** Rewrites every citation variant `extractCitedPages` accepts to the canonical `[p. N]`. */
export function normalizeCitations(text: string): string {
  return text.replace(CITATION, "[p. $1]");
}
