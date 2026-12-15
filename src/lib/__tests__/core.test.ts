import { describe, expect, it } from "vitest";
import { extractCitedPages, normalizeCitations } from "../pdf-answer";
import { readCodeBlock } from "@/components/ui/ProseText";
import { chunkDocumentPages, chunkPageText, formatPdfPageBlocks, mergePageChunks, retrieveRelevantChunks } from "../rag";
import { accuracyToQuality, calculateSM2, computeReadinessScore, computeStudyStreak } from "../sm2";

describe("SM-2 Spaced Repetition", () => {
  it("schedules 1 day on first successful recall and 6 days on second", () => {
    const base = new Date("2026-12-01T12:00:00Z");
    const first = calculateSM2({
      quality: 4,
      repetitions: 0,
      intervalDays: 1,
      easinessFactor: 2.5,
      now: base,
    });
    expect(first.repetitions).toBe(1);
    expect(first.intervalDays).toBe(1);

    const second = calculateSM2({
      quality: 4,
      repetitions: first.repetitions,
      intervalDays: first.intervalDays,
      easinessFactor: first.easinessFactor,
      now: base,
    });
    expect(second.repetitions).toBe(2);
    expect(second.intervalDays).toBe(6);
  });

  it("resets repetitions to 0 and interval to 1 day when quality < 3", () => {
    const res = calculateSM2({
      quality: 2,
      repetitions: 5,
      intervalDays: 20,
      easinessFactor: 2.6,
    });
    expect(res.repetitions).toBe(0);
    expect(res.intervalDays).toBe(1);
    expect(res.masteryDelta).toBeLessThan(0);
  });

  it("maps quiz accuracy to SM-2 quality grades", () => {
    expect(accuracyToQuality(100)).toBe(5);
    expect(accuracyToQuality(80)).toBe(4);
    expect(accuracyToQuality(50)).toBe(2);
    expect(accuracyToQuality(0)).toBe(0);
  });

  it("computes consecutive study streaks and readiness score", () => {
    const ref = new Date("2026-12-06T12:00:00Z");
    const streak = computeStudyStreak(
      [
        new Date("2026-12-06T08:00:00Z"),
        new Date("2026-12-05T19:00:00Z"),
        new Date("2026-12-04T15:00:00Z"),
        new Date("2026-12-01T15:00:00Z"),
      ],
      ref
    );
    expect(streak).toBe(3);

    const readiness = computeReadinessScore({
      masteryScores: [80, 90, 70],
      overdueCount: 1,
      streakDays: 3,
    });
    expect(readiness).toBeGreaterThan(65);
    expect(readiness).toBeLessThanOrEqual(100);
  });
});

describe("PDF RAG Chunker & Hybrid Retriever", () => {
  it("chunks long page text with overlap and preserves page number", () => {
    const longText = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} about transformers.`).join(" ");
    const chunks = chunkPageText(3, longText, 250, 50);
    expect(chunks.length).toBeGreaterThan(2);
    expect(chunks.every((c) => c.pageNumber === 3)).toBe(true);
  });

  it("chunks on word boundaries and merges overlapping chunks cleanly without duplicating or cutting words", () => {
    const sample =
      "Alice writes, Bob buys: strike $180, premium $5 a share, profit past $185. Carol writes, Dave buys: strike $150, premium $4 a share, profit past $146. Traditional options venues let a writer take on the obligation with only a fraction posted as margin.";
    const chunks = chunkPageText(19, sample, 100, 30);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0]?.content.endsWith("Traditional optio")).toBe(false);

    // Also ensure legacy mid-word overlapping chunks reconstruct cleanly
    const legacyOverlap = [
      "Alice writes, Bob buys: strike $180, profit past $146 Traditional optio",
      "Bob buys: strike $180, profit past $146 Traditional options venues let a writer post margin.",
    ];
    expect(mergePageChunks(legacyOverlap)).toBe(
      "Alice writes, Bob buys: strike $180, profit past $146 Traditional options venues let a writer post margin."
    );
    expect(mergePageChunks(chunks.map((c) => c.content))).toBe(sample);
  });

  it("formats dense PDF wall-of-text pages into running header and clean paragraphs", () => {
    const raw =
      "Building Financial Software on Solana Chapter 21: Where to Go From Here 282 Economists call it a ROSCA.62 A program can hold the pot and run the rotation. It cannot force contributions after payout. That still needs collateral or social pressure. Build it from contributions paid into a vault. A rental deposit can pay interest to the tenant. Most places let rent sit in a landlord account. Held in a neutral vault, it can earn yield instead. Design the dispute handler first so funds never get stuck.";
    const formatted = formatPdfPageBlocks(raw, "Building Financial Software on Solana");
    expect(formatted.runningHeader).toBe("Chapter 21: Where to Go From Here");
    expect(formatted.paragraphs.length).toBeGreaterThan(1);
    expect(formatted.paragraphs[0]).toContain("ROSCA. A program");
    expect(formatted.paragraphs[0]).not.toContain("Chapter 21");

    const glossaryRaw =
      "Building Financial Software on Solana Glossary 294 drain To empty an account by an attack. See the Adversary chapter. dust Sub-unit remainders left over by integer division. epoch A period of 432,000 slots.";
    const glossary = formatPdfPageBlocks(glossaryRaw, "Building Financial Software on Solana");
    expect(glossary.runningHeader).toBe("Glossary");
    expect(glossary.entries[0]?.term).toBe("drain");
    expect(glossary.entries[1]?.term).toBe("dust");
    expect(glossary.entries[2]?.term).toBe("epoch");
  });

  it("ranks the most relevant page chunk highest", () => {
    const candidates = [
      { id: "1", pageNumber: 1, chunkIndex: 0, content: "Introduction to linear algebra matrices and eigenvalues.", keywords: "" },
      { id: "2", pageNumber: 2, chunkIndex: 1, content: "Grouped-Query Attention shares KV cache heads to reduce GPU memory bandwidth.", keywords: "" },
    ];
    const results = retrieveRelevantChunks("How does GQA reduce KV cache bandwidth?", candidates, 1);
    expect(results[0]?.pageNumber).toBe(2);
  });
});

describe("chunkDocumentPages", () => {
  it("numbers chunks across pages and keeps 1-based page numbers", () => {
    const chunks = chunkDocumentPages(["first page", "", "third page"]);
    expect(chunks.map((c) => [c.pageNumber, c.chunkIndex])).toEqual([
      [1, 0],
      [3, 1],
    ]);
  });
});

describe("extractCitedPages", () => {
  it("reads ASCII and fullwidth citations, deduplicated in order", () => {
    expect(extractCitedPages("A [p. 4]. B [p.12] and 【p. 4】.")).toEqual([4, 12]);
  });

  it("reads citations with padding or zero-width characters inside the brackets", () => {
    expect(extractCitedPages("X [ p. 67 ] and Y [\u200bp. 71] and [p. 3][p. 5]")).toEqual([67, 71, 3, 5]);
    expect(extractCitedPages("no citations, just p. 4 and [4]")).toEqual([]);
  });
});

describe("normalizeCitations", () => {
  it("rewrites padded, zero-width and fullwidth citations to [p. N]", () => {
    expect(normalizeCitations("a [ p. 67 ] b [p.\u200b 5] c 【p. 9】")).toBe("a [p. 67] b [p. 5] c [p. 9]");
  });
});

describe("readCodeBlock", () => {
  it("reads a fenced block with its language and resumes after the closing fence", () => {
    const lines = ["```python", "if x:", "    y = 1", "```", "after"];
    expect(readCodeBlock(lines, 0)).toEqual({ code: "if x:\n    y = 1", language: "python", next: 4 });
  });

  it("strips the fence indentation of a block nested in a list", () => {
    const lines = ["  ```", "  a = 1", "    b = 2", "  ```"];
    expect(readCodeBlock(lines, 0)).toEqual({ code: "a = 1\n  b = 2", language: "", next: 4 });
  });

  it("runs an unclosed block to the end, so a streaming answer renders as code", () => {
    expect(readCodeBlock(["```js", "let a = 1;"], 0)).toEqual({ code: "let a = 1;", language: "js", next: 2 });
  });
});
