"use client";

import { CalendarCheck, CheckSquare, Plus, Square, Trash } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

interface PlanTask {
  id: string;
  title: string;
  completed: boolean;
}

interface PlanWeek {
  weekNumber: number;
  theme: string;
  focusTopics: string[];
  tasks: PlanTask[];
}

interface StudyPlanItem {
  id: string;
  title: string;
  examName: string;
  targetDate: string;
  hoursPerDay: number;
  level: string;
  weeksJson: string;
}

export default function StudyPlanPage() {
  const [plans, setPlans] = useState<StudyPlanItem[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [examName, setExamName] = useState("");
  const [targetDate, setTargetDate] = useState("2026-12-28");
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/study-plan")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { plans: StudyPlanItem[] } | null) => {
        if (!cancelled && data?.plans) {
          setPlans(data.plans);
          setActiveId((prev) => prev || data.plans[0]?.id || "");
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, []);

  const activePlan = plans.find((p) => p.id === activeId) ?? plans[0] ?? null;
  const weeks: PlanWeek[] = activePlan
    ? (() => {
      try {
        return JSON.parse(activePlan.weeksJson) as PlanWeek[];
      } catch {
        return [];
      }
    })()
    : [];

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (!examName.trim()) return;
    setGenerating(true);
    const res = await fetch("/api/study-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ examName: examName.trim(), targetDate, hoursPerDay, level }),
    });
    if (res.ok) {
      const { plan } = (await res.json()) as { plan: StudyPlanItem };
      setPlans((prev) => [plan, ...prev]);
      setActiveId(plan.id);
      setExamName("");
    }
    setGenerating(false);
  }

  async function toggleTask(weekNumber: number, taskId: string) {
    if (!activePlan) return;
    const updatedWeeks = weeks.map((w) =>
      w.weekNumber === weekNumber
        ? {
          ...w,
          tasks: w.tasks.map((t) =>
            t.id === taskId ? { ...t, completed: !t.completed } : t
          ),
        }
        : w
    );

    const nextJson = JSON.stringify(updatedWeeks);
    setPlans((prev) =>
      prev.map((p) => (p.id === activePlan.id ? { ...p, weeksJson: nextJson } : p))
    );

    await fetch("/api/study-plan", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planId: activePlan.id, weeks: updatedWeeks }),
    });
  }

  async function deletePlan(id: string) {
    await fetch(`/api/study-plan?id=${id}`, { method: "DELETE" });
    const next = plans.filter((p) => p.id !== id);
    setPlans(next);
    if (activeId === id) setActiveId(next[0]?.id ?? "");
  }

  const allTasks = weeks.flatMap((w) => w.tasks);
  const completedCount = allTasks.filter((t) => t.completed).length;
  const pct = allTasks.length > 0 ? Math.round((completedCount / allTasks.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-ink-border pb-5">
        <span className="inline-block rounded-full border-2 border-ink-border bg-pop-lilac px-3 py-0.5 text-xs font-bold text-[#18181B]">
          Roadmaps
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
          AI Study Plan Generator
        </h1>
        <p className="mt-1 text-sm text-muted">
          Build exam-targeted weekly milestones calibrated to your schedule and current level.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-4 space-y-5">
          <form onSubmit={handleGenerate} className="brutal-card p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-ink flex items-center gap-2">
              <Plus className="h-4 w-4" weight="bold" />
              Create Roadmap
            </h2>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Exam or Goal</label>
              <input
                required
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="e.g. Distributed Systems Final"
                className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-sm text-ink outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Target Date</label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-xs text-ink outline-none"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-bold text-ink">Hours / Day</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Number(e.target.value))}
                  className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-xs text-ink outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Starting Level</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as typeof level)}
                className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-xs text-ink outline-none"
              >
                <option value="beginner">Beginner (Building fundamentals)</option>
                <option value="intermediate">Intermediate (Connecting concepts)</option>
                <option value="advanced">Advanced (Mock exams &amp; edge cases)</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={generating}
              className="btn-primary w-full px-4 py-2.5 text-sm disabled:opacity-50"
            >
              {generating ? "Generating roadmap..." : "Generate Study Plan"}
            </button>
          </form>

          <div className="brutal-card p-5 space-y-2.5">
            <p className="text-xs font-bold uppercase text-muted">Saved Plans ({plans.length})</p>
            <div className="space-y-1.5">
              {plans.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between rounded-lg border-2 px-3 py-2 text-xs font-semibold ${activePlan?.id === p.id
                      ? "border-ink-border bg-accent text-[#18181B]"
                      : "border-transparent bg-canvas text-ink hover:bg-subtle"
                    }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveId(p.id)}
                    className="flex-1 truncate text-left"
                  >
                    {p.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePlan(p.id)}
                    className="ml-2 hover:text-pastel-red-fg"
                    aria-label="Delete plan"
                  >
                    <Trash className="h-3.5 w-3.5" weight="bold" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <section className="lg:col-span-8">
          {!activePlan ? (
            <div className="brutal-card p-14 text-center">
              <CalendarCheck className="mx-auto h-9 w-9 text-ink" weight="bold" />
              <p className="mt-3 font-display text-xl font-bold text-ink">
                No study plan selected
              </p>
              <p className="mt-1 text-xs text-muted">
                Create a study plan on the left to generate weekly milestones.
              </p>
            </div>
          ) : (
            <div className="brutal-card-lg p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-2 border-ink-border pb-5">
                <div>
                  <span className="inline-block rounded-full border-2 border-ink-border bg-pop-sky px-3 py-0.5 text-xs font-bold text-[#18181B]">
                    Target {activePlan.targetDate} · {activePlan.hoursPerDay}h/day ·{" "}
                    {activePlan.level}
                  </span>
                  <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink">
                    {activePlan.title}
                  </h2>
                </div>
                <div className="rounded-xl border-2 border-ink-border bg-pop-mint px-4 py-2 text-[#18181B] text-center">
                  <p className="font-display text-2xl font-bold">{pct}%</p>
                  <p className="text-[11px] font-bold">
                    {completedCount}/{allTasks.length} tasks
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                {weeks.map((week) => (
                  <div
                    key={week.weekNumber}
                    className="rounded-xl border-2 border-ink-border bg-canvas p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-base font-bold text-ink">
                        Week {week.weekNumber}: {week.theme}
                      </h3>
                      <div className="flex flex-wrap gap-1.5">
                        {week.focusTopics.map((ft) => (
                          <span
                            key={ft}
                            className="rounded-full border border-ink-border bg-accent px-2.5 py-0.5 text-[11px] font-bold text-[#18181B]"
                          >
                            {ft}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      {week.tasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => toggleTask(week.weekNumber, task.id)}
                          className="flex w-full items-center gap-3 rounded-lg border-2 border-ink-border bg-surface px-3.5 py-2.5 text-left text-xs font-semibold transition hover:bg-subtle"
                        >
                          {task.completed ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-pastel-green-fg" weight="bold" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-muted" weight="bold" />
                          )}
                          <span className={task.completed ? "line-through text-muted" : "text-ink"}>
                            {task.title}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
