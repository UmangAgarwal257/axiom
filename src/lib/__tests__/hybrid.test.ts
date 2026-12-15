import { afterEach, describe, expect, it, vi } from "vitest";
import { hybridCandidates, type ChunkCandidate } from "../rag";
import { retrievePassages } from "../retrieval";

const chunk = (id: string, pageNumber: number, content: string): ChunkCandidate => ({
  id,
  pageNumber,
  chunkIndex: pageNumber,
  content,
  keywords: "",
});

const chunks = [
  chunk("power", 1, "Mitochondria produce most of the cell's ATP through cellular respiration."),
  chunk("ribosome", 2, "The ribosome translates messenger RNA into proteins."),
  chunk("leaf", 3, "Photosynthesis happens in chloroplasts inside plant cells."),
];

describe("hybridCandidates", () => {
  it("unions keyword and semantic candidates without duplicates", () => {
    const ids = hybridCandidates("ribosome RNA", chunks, ["power", "ribosome"]).map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(["ribosome", "power"]));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ignores semantic ids that are not chunks of this document", () => {
    const ids = hybridCandidates("ribosome", chunks, ["unknown-id"]).map((c) => c.id);
    expect(ids).not.toContain("unknown-id");
  });
});

describe("retrievePassages", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("falls back to keyword search when Cloudflare is not configured", async () => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "");
    const top = await retrievePassages("ribosome RNA", chunks, ["power"], 1);
    expect(top.map((c) => c.id)).toEqual(["ribosome"]);
  });

  it("orders candidates by the reranker's scores", async () => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "account");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "token");
    // Score whichever candidate mentions mitochondria highest, wherever it sits in the request.
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const { contexts } = JSON.parse(String(init.body)) as { contexts: Array<{ text: string }> };
      const response = contexts.map((c, id) => ({ id, score: c.text.includes("Mitochondria") ? 0.9 : 0.1 }));
      return new Response(JSON.stringify({ success: true, result: { response } }));
    });
    const top = await retrievePassages("Which organelle is the power plant?", chunks, ["power", "leaf"], 1);
    expect(top[0]?.id).toBe("power");
  });

  it("falls back to keyword search when the reranker fails", async () => {
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "account");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "token");
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const top = await retrievePassages("ribosome RNA", chunks, ["power"], 1);
    expect(top.map((c) => c.id)).toEqual(["ribosome"]);
  });
});
