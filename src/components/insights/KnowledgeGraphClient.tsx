"use client";

import { ArrowLeft, Play } from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatRelativeDate } from "@/lib/utils";

interface GraphNode {
  id: string;
  topic: string;
  category: string;
  masteryScore: number;
  intervalDays: number;
  easinessFactor: number;
  repetitions: number;
  nextReviewAt: string;
  prerequisites: string[];
}

export function KnowledgeGraphClient({ initialNodes }: { initialNodes?: GraphNode[] } = {}) {
  const [nodes, setNodes] = useState<GraphNode[]>(initialNodes ?? []);
  const [selected, setSelected] = useState<GraphNode | null>(initialNodes?.[0] ?? null);
  const [loading, setLoading] = useState(!initialNodes);

  useEffect(() => {
    if (initialNodes) return;
    fetch("/api/insights")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.nodes) {
          setNodes(d.nodes);
          setSelected(d.nodes[0] ?? null);
        }
        setLoading(false);
      });
  }, [initialNodes]);

  const layout = useMemo(() => {
    const byName = new Map(nodes.map((n) => [n.topic, n]));
    const depthMemo = new Map<string, number>();

    const getDepth = (name: string, seen = new Set<string>()): number => {
      if (depthMemo.has(name)) return depthMemo.get(name)!;
      if (seen.has(name)) return 0;
      seen.add(name);
      const node = byName.get(name);
      if (!node || node.prerequisites.length === 0) {
        depthMemo.set(name, 0);
        return 0;
      }
      const d =
        1 +
        Math.max(
          ...node.prerequisites.map((p) => (byName.has(p) ? getDepth(p, seen) : 0))
        );
      depthMemo.set(name, d);
      return d;
    };

    const layers = new Map<number, GraphNode[]>();
    for (const n of nodes) {
      const d = getDepth(n.topic);
      const arr = layers.get(d) ?? [];
      arr.push(n);
      layers.set(d, arr);
    }

    const positions = new Map<string, { x: number; y: number }>();
    const width = 840;
    const layerKeys = Array.from(layers.keys()).sort((a, b) => a - b);
    const height = Math.max(420, layerKeys.length * 145 + 60);

    layerKeys.forEach((layerIdx, row) => {
      const rowNodes = layers.get(layerIdx) ?? [];
      const spacing = width / (rowNodes.length + 1);
      rowNodes.forEach((n, col) => {
        positions.set(n.topic, {
          x: spacing * (col + 1),
          y: 80 + row * 140,
        });
      });
    });

    const edges: Array<{ from: string; to: string }> = [];
    for (const n of nodes) {
      for (const prereq of n.prerequisites) {
        if (positions.has(prereq)) {
          edges.push({ from: prereq, to: n.topic });
        }
      }
    }

    return { positions, edges, width, height };
  }, [nodes]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-ink-border pb-4">
        <div className="flex items-center gap-3">
          <Link href="/insights" className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" weight="bold" />
            Insights
          </Link>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              Concept Knowledge Graph
            </h1>
            <p className="text-xs text-muted">
              Click any node to inspect prerequisites and SM-2 schedule.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold text-[#18181B]">
          <span className="rounded-full border-2 border-ink-border bg-pop-mint px-2.5 py-0.5">
            Mastered ≥75%
          </span>
          <span className="rounded-full border-2 border-ink-border bg-accent px-2.5 py-0.5">
            Developing
          </span>
          <span className="rounded-full border-2 border-ink-border bg-pop-coral px-2.5 py-0.5">
            Weak &lt;60%
          </span>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-96 w-full" />
      ) : nodes.length === 0 ? (
        <div className="brutal-card p-14 text-center space-y-4">
          <h2 className="font-display text-xl font-bold text-ink">No concepts mapped yet</h2>
          <p className="mx-auto max-w-md text-xs text-muted">
            Run a diagnostic quiz in Learning Insights or study a topic in the Tutor Workbench to
            start populating your knowledge graph.
          </p>
          <Link href="/insights" className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs">
            <Play className="h-3.5 w-3.5" weight="bold" />
            Take First Quiz
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 brutal-card-lg p-5 overflow-x-auto">
            <svg viewBox={`0 0 ${layout.width} ${layout.height}`} className="w-full min-w-[640px] h-auto">
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="9"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#18181B" />
                </marker>
              </defs>

              {layout.edges.map((edge) => {
                const from = layout.positions.get(edge.from);
                const to = layout.positions.get(edge.to);
                if (!from || !to) return null;
                return (
                  <line
                    key={`${edge.from}->${edge.to}`}
                    x1={from.x}
                    y1={from.y + 28}
                    x2={to.x}
                    y2={to.y - 32}
                    stroke="#18181B"
                    strokeOpacity={0.35}
                    strokeWidth="2"
                    markerEnd="url(#arrow)"
                  />
                );
              })}

              {nodes.map((node) => {
                const pos = layout.positions.get(node.topic);
                if (!pos) return null;
                const isSelected = selected?.id === node.id;
                const fill =
                  node.masteryScore >= 75
                    ? "#7AE5B8"
                    : node.masteryScore >= 60
                    ? "#FFD13B"
                    : "#FF8E72";

                return (
                  <g
                    key={node.id}
                    transform={`translate(${pos.x}, ${pos.y})`}
                    onClick={() => setSelected(node)}
                    className="cursor-pointer"
                  >
                    <rect
                      x="-90"
                      y="-24"
                      width="184"
                      height="52"
                      rx="10"
                      fill="#18181B"
                    />
                    <rect
                      x="-94"
                      y="-28"
                      width="184"
                      height="52"
                      rx="10"
                      fill={isSelected ? fill : "#FFFDF9"}
                      stroke="#18181B"
                      strokeWidth="2"
                    />
                    <circle cx="-74" cy="-2" r="6" fill={fill} stroke="#18181B" strokeWidth="1.5" />
                    <text x="-60" y="-5" className="fill-[#18181B] text-[11px] font-bold">
                      {node.topic.length > 19 ? `${node.topic.slice(0, 17)}…` : node.topic}
                    </text>
                    <text x="-60" y="12" className="fill-[#52525B] font-mono text-[10px] font-bold">
                      {node.masteryScore}% · {node.intervalDays}d
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <aside className="lg:col-span-4 brutal-card p-6 space-y-5">
            {selected ? (
              <>
                <div>
                  <span className="rounded-full border-2 border-ink-border bg-pop-sky px-2.5 py-0.5 text-xs font-bold text-[#18181B]">
                    {selected.category}
                  </span>
                  <h2 className="mt-2.5 font-display text-2xl font-bold tracking-tight text-ink">
                    {selected.topic}
                  </h2>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border-2 border-ink-border bg-canvas p-3">
                    <p className="text-xs font-bold uppercase text-muted">Mastery</p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-ink">
                      {selected.masteryScore}%
                    </p>
                  </div>
                  <div className="rounded-xl border-2 border-ink-border bg-canvas p-3">
                    <p className="text-xs font-bold uppercase text-muted">SM-2 Ease</p>
                    <p className="mt-0.5 font-display text-2xl font-bold text-ink">
                      {selected.easinessFactor.toFixed(2)}
                    </p>
                  </div>
                  <div className="rounded-xl border-2 border-ink-border bg-canvas p-3">
                    <p className="text-xs font-bold uppercase text-muted">Interval</p>
                    <p className="mt-0.5 font-mono text-base font-bold text-ink">
                      {selected.intervalDays}d
                    </p>
                  </div>
                  <div className="rounded-xl border-2 border-ink-border bg-canvas p-3">
                    <p className="text-xs font-bold uppercase text-muted">Next Review</p>
                    <p className="mt-0.5 text-xs font-bold text-ink">
                      {formatRelativeDate(selected.nextReviewAt)}
                    </p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase text-muted mb-2">Prerequisites</p>
                  {selected.prerequisites.length === 0 ? (
                    <p className="text-xs text-muted">Foundational node (no prerequisites).</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {selected.prerequisites.map((p) => (
                        <span
                          key={p}
                          className="rounded-lg border-2 border-ink-border bg-canvas px-2.5 py-1 text-xs font-semibold text-ink"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <Link
                  href={`/insights?quiz=${encodeURIComponent(selected.topic)}`}
                  className="btn-primary inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm"
                >
                  <Play className="h-4 w-4" weight="bold" />
                  Quiz this concept
                </Link>
              </>
            ) : (
              <p className="text-xs text-muted">Click any topic node to inspect its SM-2 state.</p>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
