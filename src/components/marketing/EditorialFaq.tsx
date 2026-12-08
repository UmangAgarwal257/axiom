"use client";

import { Minus, Plus } from "@phosphor-icons/react";
import { useState } from "react";

const FAQS = [
  {
    q: "How does the AI Tutor remember what I am studying?",
    a: "After every exchange, Axiom extracts study goals, conceptual weak spots, and preferred explanation styles into persistent memory and loads them into future threads automatically.",
  },
  {
    q: "How do PDF citations verify the AI's answers?",
    a: "Uploaded PDFs are parsed page-by-page and indexed with overlap. Every answer attaches clickable [p. X] badges that scroll the split-pane reader straight to the source page.",
  },
  {
    q: "How does SM-2 spaced repetition work with quizzes?",
    a: "Quiz accuracy is mapped to a 0–5 recall grade in SuperMemo SM-2, updating your ease factor, next review interval, exam readiness score, and concept knowledge graph.",
  },
  {
    q: "How are my notes, PDFs, and study schedules stored?",
    a: "All threads, uploaded PDFs, SM-2 mastery scores, notes, study plans, and notification settings are stored per user account in your database via Drizzle ORM and Better Auth.",
  },
];

export function EditorialFaq() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <div className="space-y-3">
      {FAQS.map((item, idx) => {
        const isOpen = openIdx === idx;
        return (
          <div key={item.q} className="brutal-card overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenIdx(isOpen ? null : idx)}
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold text-ink transition hover:bg-subtle/60"
            >
              <span>{item.q}</span>
              <span className="ml-4 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-ink-border bg-accent text-[#18181B]">
                {isOpen ? (
                  <Minus className="h-3.5 w-3.5" weight="bold" />
                ) : (
                  <Plus className="h-3.5 w-3.5" weight="bold" />
                )}
              </span>
            </button>
            {isOpen && (
              <div className="border-t-2 border-ink-border bg-canvas px-5 py-4 text-sm leading-relaxed text-body">
                {item.a}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
