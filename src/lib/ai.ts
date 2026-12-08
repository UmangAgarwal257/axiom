import { createGroq } from "@ai-sdk/groq";

export const DEFAULT_GROQ_MODEL = process.env.GROQ_MODEL ?? "openai/gpt-oss-120b";
export const FAST_GROQ_MODEL = process.env.GROQ_FAST_MODEL ?? "openai/gpt-oss-20b";

const PRIMARY_CANDIDATES = [
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "llama-3.3-70b-versatile",
  "openai/gpt-oss-20b",
  "llama-3.1-8b-instant",
];

const FAST_CANDIDATES = [
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
  "llama-3.1-8b-instant",
  "openai/gpt-oss-120b",
];

let cachedModels: { ids: Set<string>; fetchedAt: number } | null = null;

export function isGroqConfigured(): boolean {
  return Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim().length > 0);
}

async function fetchAccessibleModelIds(): Promise<Set<string> | null> {
  if (!isGroqConfigured()) return null;
  const now = Date.now();
  if (cachedModels && now - cachedModels.fetchedAt < 5 * 60 * 1000) {
    return cachedModels.ids;
  }

  try {
    const res = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY?.trim()}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { data?: Array<{ id: string }> };
    if (!Array.isArray(data.data)) return null;
    const ids = new Set(data.data.map((m) => m.id));
    cachedModels = { ids, fetchedAt: now };
    return ids;
  } catch {
    return null;
  }
}

export async function resolveGroqModelId(tier: "primary" | "fast" = "primary"): Promise<string> {
  const envOverride = tier === "primary" ? process.env.GROQ_MODEL : process.env.GROQ_FAST_MODEL;
  const ids = await fetchAccessibleModelIds();

  if (envOverride && (!ids || ids.has(envOverride))) {
    return envOverride;
  }

  const candidates = tier === "primary" ? PRIMARY_CANDIDATES : FAST_CANDIDATES;
  if (ids) {
    const match = candidates.find((c) => ids.has(c));
    if (match) return match;
  }

  return tier === "primary" ? DEFAULT_GROQ_MODEL : FAST_GROQ_MODEL;
}

export function getGroqModel(modelId: string = DEFAULT_GROQ_MODEL) {
  const groq = createGroq({
    apiKey: (process.env.GROQ_API_KEY ?? "").trim(),
  });
  return groq(modelId);
}

export async function getResolvedGroqModel(tier: "primary" | "fast" = "primary") {
  const modelId = await resolveGroqModelId(tier);
  return getGroqModel(modelId);
}
