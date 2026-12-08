"use client";

import { BookOpen, Brain, CheckCircle, Sparkle } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";

type TabId = "quiz" | "pdf" | "sm2";

export function InteractivePreview() {
  const [tab, setTab] = useState<TabId>("quiz");
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [highlightedPage, setHighlightedPage] = useState<number>(1);

  return (
    <div className="brutal-card-lg overflow-hidden">
      {/* Tactile Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink-border bg-subtle px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="h-3 w-3 rounded-full border-2 border-ink-border bg-pop-coral" />
          <span className="h-3 w-3 rounded-full border-2 border-ink-border bg-accent" />
          <span className="h-3 w-3 rounded-full border-2 border-ink-border bg-pop-mint" />
          <span className="ml-2 font-mono text-xs font-semibold text-ink">axiom.studio</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "quiz" as const, label: "Tutor + Quiz", icon: Sparkle, activeBg: "bg-accent" },
            { id: "pdf" as const, label: "PDF Citations", icon: BookOpen, activeBg: "bg-pop-sky" },
            { id: "sm2" as const, label: "SM-2 Schedule", icon: Brain, activeBg: "bg-pop-mint" },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border-2 border-ink-border px-3 py-1 text-xs font-bold text-[#18181B] transition ${
                  active
                    ? `${t.activeBg} shadow-[2px_2px_0px_var(--border-ink)]`
                    : "bg-surface text-ink hover:bg-canvas"
                }`}
              >
                <Icon className="h-3.5 w-3.5" weight="bold" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Stage Body */}
      <div className="min-h-[320px] bg-surface p-6 flex flex-col justify-between">
        <AnimatePresence mode="wait">
          {tab === "quiz" && (
            <motion.div
              key="quiz"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full border-2 border-ink-border bg-pop-sky px-3 py-0.5 text-xs font-bold text-[#18181B]">
                  Try clicking an answer
                </span>
                <span className="font-mono text-xs font-medium text-muted">
                  Memory: ML Systems Midterm
                </span>
              </div>

              <div className="rounded-xl border-2 border-ink-border bg-canvas p-4 space-y-3">
                <p className="text-sm font-bold text-ink">
                  Why does scaled dot-product attention divide by sqrt(d_k)?
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    "To prevent softmax from saturating into tiny gradients",
                    "To eliminate positional encodings completely",
                    "To double the KV cache memory footprint",
                    "To turn attention into O(n) recurrence",
                  ].map((opt, idx) => {
                    const isPicked = pickedOption === idx;
                    const isCorrect = idx === 0;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setPickedOption(idx)}
                        className={`rounded-lg border-2 border-ink-border px-3 py-2 text-left text-xs font-semibold transition ${
                          isPicked && isCorrect
                            ? "bg-pop-mint text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
                            : isPicked
                            ? "bg-pop-coral text-[#18181B]"
                            : "bg-surface text-ink hover:bg-subtle"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {pickedOption !== null && (
                  <div className="flex items-center gap-2 rounded-lg border-2 border-ink-border bg-accent/40 px-3 py-2 text-xs font-semibold text-ink">
                    <CheckCircle className="h-4 w-4 shrink-0" weight="bold" />
                    {pickedOption === 0
                      ? "Correct! SM-2 interval updated from 1 day to 6 days (EF 2.60)."
                      : "Not quite — dividing by sqrt(d_k) keeps dot-product variance at 1 so softmax gradients stay healthy."}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {tab === "pdf" && (
            <motion.div
              key="pdf"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div className="rounded-xl border-2 border-ink-border bg-canvas p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="rounded-md border-2 border-ink-border bg-pop-sky px-2 py-0.5 font-mono text-xs font-bold text-[#18181B]">
                    Page {highlightedPage}
                  </span>
                  <span className="font-mono text-xs text-muted">transformer-notes.pdf</span>
                </div>
                {highlightedPage === 3 ? (
                  <p className="rounded-lg border-2 border-ink-border bg-accent/45 p-3 text-xs font-medium leading-relaxed text-ink">
                    &ldquo;Grouped-Query Attention (GQA) shares Key and Value heads across multiple
                    Query heads to shrink KV cache memory bandwidth bottlenecks.&rdquo;
                  </p>
                ) : (
                  <p className="rounded-lg border-2 border-ink-border bg-surface p-3 text-xs leading-relaxed text-body">
                    &ldquo;Scaled dot-product attention divides Q*K^T by sqrt(d_k) before softmax to
                    prevent vanishing gradients when dimensionality is large.&rdquo;
                  </p>
                )}
              </div>

              <div className="rounded-xl border-2 border-ink-border bg-canvas p-4 space-y-3">
                <span className="inline-block rounded-md border-2 border-ink-border bg-pop-mint px-2 py-0.5 text-xs font-bold text-[#18181B]">
                  Click a badge to jump
                </span>
                <p className="text-xs leading-relaxed text-body">
                  Attention stays numerically stable via sqrt(d_k) scaling{" "}
                  <button
                    type="button"
                    onClick={() => setHighlightedPage(1)}
                    className="mx-0.5 inline-flex items-center rounded border-2 border-ink-border bg-accent px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#18181B]"
                  >
                    p. 1
                  </button>
                  , while inference scales cleanly using GQA{" "}
                  <button
                    type="button"
                    onClick={() => setHighlightedPage(3)}
                    className="mx-0.5 inline-flex items-center rounded border-2 border-ink-border bg-pop-sky px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#18181B]"
                  >
                    p. 3
                  </button>
                  .
                </p>
              </div>
            </motion.div>
          )}

          {tab === "sm2" && (
            <motion.div
              key="sm2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="space-y-3"
            >
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border-2 border-ink-border bg-pop-sky p-3 text-[#18181B]">
                  <p className="text-[11px] font-bold uppercase">Readiness</p>
                  <p className="font-display text-2xl font-bold">78%</p>
                </div>
                <div className="rounded-xl border-2 border-ink-border bg-accent p-3 text-[#18181B]">
                  <p className="text-[11px] font-bold uppercase">Streak</p>
                  <p className="font-display text-2xl font-bold">7 days</p>
                </div>
                <div className="rounded-xl border-2 border-ink-border bg-pop-mint p-3 text-[#18181B]">
                  <p className="text-[11px] font-bold uppercase">Due Now</p>
                  <p className="font-display text-2xl font-bold">4 topics</p>
                </div>
              </div>

              <div className="space-y-2">
                {[
                  { name: "KV Cache & Inference Scaling", pct: 44, tag: "Weak Spot", bg: "bg-pop-coral" },
                  { name: "Distributed Consensus (Raft)", pct: 49, tag: "Overdue 3d", bg: "bg-accent" },
                  { name: "Self-Attention & Transformers", pct: 71, tag: "Due Today", bg: "bg-pop-mint" },
                ].map((item) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between rounded-lg border-2 border-ink-border bg-canvas px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-bold text-ink">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-ink">{item.pct}%</span>
                      <span
                        className={`rounded-full border-2 border-ink-border px-2 py-0.5 text-[10px] font-bold text-[#18181B] ${item.bg}`}
                      >
                        {item.tag}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
