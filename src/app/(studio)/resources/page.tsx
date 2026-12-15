"use client";

import { ArrowSquareOut, BookmarkSimple, MagnifyingGlass, Trash } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

interface ResourceItem {
  id: string;
  topic: string;
  title: string;
  url: string;
  summary: string;
  resourceType: string;
  difficulty: string;
  sourceDomain: string;
}

export default function ResourcesPage() {
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">(
    "intermediate"
  );
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/resources")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { resources: ResourceItem[] } | null) => {
        if (!cancelled && data?.resources) {
          setResources(data.resources);
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCurate(e: React.FormEvent) {
    e.preventDefault();
    if (!topic.trim()) return;
    setLoading(true);
    setError(null);
    const res = await fetch("/api/resources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: topic.trim(), difficulty }),
    });
    if (res.ok) {
      const data = (await res.json()) as { resources: ResourceItem[] };
      setResources((prev) => [...data.resources, ...prev]);
      setTopic("");
    } else {
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      setError(data?.error ?? "Could not curate resources. Please try again.");
    }
    setLoading(false);
  }

  async function handleDelete(id: string) {
    await fetch(`/api/resources?id=${id}`, { method: "DELETE" });
    setResources((prev) => prev.filter((r) => r.id !== id));
  }

  const visible = resources.filter(
    (r) =>
      !filter.trim() ||
      r.topic.toLowerCase().includes(filter.toLowerCase()) ||
      r.title.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-ink-border pb-5">
        <div>
          <span className="inline-block rounded-full border-2 border-ink-border bg-pop-coral px-3 py-0.5 text-xs font-bold text-[#18181B]">
            Resource Curator
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
            Curated Study Library
          </h1>
          <p className="mt-1 text-sm text-muted">
            Discover and save canonical explainers, documentation, and papers by topic.
          </p>
        </div>

        <div className="relative">
          <MagnifyingGlass className="absolute left-3 top-2.5 h-4 w-4 text-ink" weight="bold" />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter saved links..."
            className="rounded-lg border-2 border-ink-border bg-surface pl-9 pr-3 py-2 text-xs font-medium text-ink outline-none"
          />
        </div>
      </div>

      <form
        onSubmit={handleCurate}
        className="brutal-card p-4 flex flex-col sm:flex-row gap-3"
      >
        <input
          required
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Topic to curate (e.g. Transformer Attention, B-Trees, Raft Consensus)..."
          className="flex-1 rounded-lg border-2 border-ink-border bg-canvas px-3.5 py-2 text-sm text-ink outline-none"
        />
        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value as typeof difficulty)}
          className="rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-xs font-semibold text-ink outline-none"
        >
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="btn-primary inline-flex items-center justify-center gap-2 px-5 py-2 text-xs disabled:opacity-50"
        >
          <BookmarkSimple className="h-4 w-4" weight="bold" />
          {loading ? "Curating..." : "Curate Resources"}
        </button>
      </form>
      {error && (
        <div role="alert" className="rounded-xl border-2 border-ink-border bg-pastel-red-bg px-4 py-3 text-xs font-semibold text-pastel-red-fg">
          {error}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="brutal-card p-12 text-center space-y-2">
          <BookmarkSimple className="mx-auto h-8 w-8 text-ink" weight="bold" />
          <p className="font-display text-lg font-bold text-ink">No saved resources yet</p>
          <p className="text-xs text-muted">
            Enter any topic above to curate high-signal articles, papers, and documentation.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visible.map((item) => (
            <div
              key={item.id}
              className="brutal-card brutal-card-hover flex flex-col justify-between p-6"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full border-2 border-ink-border bg-pop-sky px-2.5 py-0.5 text-xs font-bold capitalize text-[#18181B]">
                    {item.resourceType} · {item.difficulty}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    aria-label="Delete resource"
                    className="text-muted hover:text-pastel-red-fg"
                  >
                    <Trash className="h-4 w-4" weight="bold" />
                  </button>
                </div>
                <div>
                  <p className="font-mono text-xs font-bold text-muted">{item.topic}</p>
                  <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink">
                    {item.title}
                  </h2>
                </div>
                <p className="text-xs leading-relaxed text-body">{item.summary}</p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t-2 border-ink-border/15 pt-3">
                <span className="font-mono text-xs font-medium text-muted">{item.sourceDomain}</span>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
                >
                  Open
                  <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
