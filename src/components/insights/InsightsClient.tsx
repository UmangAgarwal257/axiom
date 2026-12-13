"use client";

import {
  ArrowsClockwise,
  Brain,
  CheckCircle,
  Flame,
  GitBranch,
  Play,
  Sparkle,
  Warning,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatMinutes, formatRelativeDate } from "@/lib/utils";

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

interface InsightsPayload {
  readinessScore: number;
  streakDays: number;
  totalMinutes: number;
  avgQuizPct: number;
  dueReviews: Array<{
    id: string;
    topic: string;
    category: string;
    masteryScore: number;
    intervalDays: number;
    nextReviewAt: string;
  }>;
  radarData: Array<{ topic: string; fullTopic: string; mastery: number; target: number }>;
  heatmap: Array<{ date: string; minutes: number }>;
  velocity: Array<{ week: string; minutes: number; quizzes: number }>;
  weakSpots: Array<{
    id: string;
    topic: string;
    category: string;
    masteryScore: number;
    intervalDays: number;
    nextReviewAt: string;
  }>;
}

function ReadinessGauge({ score }: { score: number }) {
  const radius = 50;
  const circumference = Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 126 76" className="w-32 h-20 overflow-visible">
        <path
          d="M 13 63 A 50 50 0 0 1 113 63"
          fill="none"
          stroke="#18181B"
          strokeOpacity={0.18}
          strokeWidth="10"
          strokeLinecap="round"
        />
        <path
          d="M 13 63 A 50 50 0 0 1 113 63"
          fill="none"
          stroke="#18181B"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
        <text
          x="63"
          y="56"
          textAnchor="middle"
          className="fill-[#18181B] font-display text-xl font-bold"
        >
          {score}%
        </text>
      </svg>
      <span className="text-xs font-bold uppercase text-[#18181B]">Exam Readiness</span>
    </div>
  );
}

export function InsightsClient({ initialData }: { initialData?: InsightsPayload } = {}) {
  const searchParams = useSearchParams();
  const initialQuizTopic = searchParams.get("quiz");

  const [data, setData] = useState<InsightsPayload | null>(initialData ?? null);
  const [advice, setAdvice] = useState<string | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);

  const [quizTopic, setQuizTopic] = useState<string>("");
  const [customTopic, setCustomTopic] = useState<string>("");
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizSubmitted, setQuizSubmitted] = useState<{
    score: number;
    total: number;
    nextReviewAt: string;
    intervalDays: number;
    masteryScore: number;
  } | null>(null);

  const loadInsights = useCallback(async () => {
    const res = await fetch("/api/insights");
    if (res.ok) setData(await res.json());
  }, []);

  const loadAdvice = useCallback(async () => {
    setLoadingAdvice(true);
    const res = await fetch("/api/insights", { method: "POST" });
    if (res.ok) {
      const json = await res.json();
      setAdvice(json.recommendation);
    }
    setLoadingAdvice(false);
  }, []);

  const startQuiz = useCallback(async (topic: string) => {
    setQuizTopic(topic);
    setQuestions([]);
    setSelectedAnswers({});
    setQuizSubmitted(null);
    setQuizLoading(true);
    const res = await fetch("/api/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
    });
    if (res.ok) {
      const json = await res.json();
      setQuestions(json.questions ?? []);
    }
    setQuizLoading(false);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!initialData) {
      fetch("/api/insights")
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => {
          if (!cancelled && d) setData(d);
        })
        .catch(() => { });
    }

    fetch("/api/insights", { method: "POST" })
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!cancelled && d?.recommendation) setAdvice(d.recommendation);
      })
      .catch(() => { });

    return () => {
      cancelled = true;
    };
  }, [initialData]);

  useEffect(() => {
    if (!initialQuizTopic) return;
    let cancelled = false;
    fetch("/api/quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: initialQuizTopic }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.questions) {
          setQuizTopic(initialQuizTopic);
          setSelectedAnswers({});
          setQuizSubmitted(null);
          setQuestions(json.questions);
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [initialQuizTopic]);

  async function submitQuiz() {
    if (questions.length === 0) return;
    let score = 0;
    const answerList = questions.map((q) => {
      const chosen = selectedAnswers[q.id] ?? -1;
      if (chosen === q.correctIndex) score += 1;
      return { id: q.id, chosen, correct: q.correctIndex };
    });

    const res = await fetch("/api/quiz", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic: quizTopic,
        score,
        totalQuestions: questions.length,
        questions,
        answers: answerList,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      setQuizSubmitted({
        score,
        total: questions.length,
        nextReviewAt: json.sm2.nextReviewAt,
        intervalDays: json.sm2.intervalDays,
        masteryScore: json.masteryScore,
      });
      await loadInsights();
    }
  }

  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-72" />
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72 w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b-2 border-ink-border pb-5">
        <div>
          <span className="inline-block rounded-full border-2 border-ink-border bg-pop-mint px-3 py-0.5 text-xs font-bold text-[#18181B]">
            Analyst Engine
          </span>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
            Learning Insights &amp; SM-2
          </h1>
          <p className="mt-1 text-sm text-muted">
            Spaced-repetition queue, mastery radar, study consistency, and weak-spot diagnostics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link href="/insights/knowledge-graph" className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
            <GitBranch className="h-4 w-4" weight="bold" />
            Knowledge Graph
          </Link>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (customTopic.trim()) {
                startQuiz(customTopic.trim());
                setCustomTopic("");
              }
            }}
            className="flex gap-1.5"
          >
            <input
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="Quiz any topic..."
              className="w-44 rounded-lg border-2 border-ink-border bg-surface px-3 py-2 text-xs text-ink outline-none"
            />
            <button type="submit" className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
              <Play className="h-3.5 w-3.5" weight="bold" />
              Quiz
            </button>
          </form>
        </div>
      </div>

      {/* Analyst Synthesis */}
      <div className="brutal-card bg-pop-lilac/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 rounded-lg border-2 border-ink-border bg-accent p-2 text-[#18181B]">
            <Sparkle className="h-4 w-4" weight="bold" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase text-ink">Analyst Recommendation</p>
            {loadingAdvice ? (
              <Skeleton className="mt-1.5 h-4 w-80" />
            ) : (
              <p className="mt-0.5 text-sm font-medium text-ink">{advice}</p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={loadAdvice}
          disabled={loadingAdvice}
          className="btn-secondary inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs"
        >
          <ArrowsClockwise
            className={`h-3.5 w-3.5 ${loadingAdvice ? "animate-spin" : ""}`}
            weight="bold"
          />
          Refresh
        </button>
      </div>

      {/* Interactive Quiz Panel */}
      {(quizLoading || questions.length > 0) && (
        <section className="brutal-card-lg p-6 space-y-5">
          <div className="flex items-center justify-between border-b-2 border-ink-border pb-3">
            <div>
              <span className="inline-block rounded-full border-2 border-ink-border bg-accent px-2.5 py-0.5 text-xs font-bold text-[#18181B]">
                SM-2 Diagnostic Quiz
              </span>
              <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink">
                {quizTopic}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setQuestions([]);
                setQuizTopic("");
                setQuizSubmitted(null);
              }}
              className="btn-secondary p-1.5"
            >
              <X className="h-4 w-4" weight="bold" />
            </button>
          </div>

          {quizLoading ? (
            <div className="space-y-3 py-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border-2 border-ink-border bg-canvas p-4 space-y-3">
                  <p className="text-sm font-bold text-ink">
                    <span className="mr-2 font-mono">{idx + 1}.</span>
                    {q.question}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => {
                      const chosen = selectedAnswers[q.id] === optIdx;
                      const isCorrect = quizSubmitted && optIdx === q.correctIndex;
                      const isWrongChosen =
                        quizSubmitted && chosen && optIdx !== q.correctIndex;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={Boolean(quizSubmitted)}
                          onClick={() =>
                            setSelectedAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className={`rounded-lg border-2 border-ink-border px-3.5 py-2.5 text-left text-xs font-semibold transition ${isCorrect
                              ? "bg-pop-mint text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
                              : isWrongChosen
                                ? "bg-pop-coral text-[#18181B]"
                                : chosen
                                  ? "bg-accent text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
                                  : "bg-surface text-ink hover:bg-subtle"
                            }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {quizSubmitted && (
                    <p className="border-t-2 border-ink-border/15 pt-2.5 text-xs text-body">
                      <span className="font-bold text-ink">Explanation: </span>
                      {q.explanation}
                    </p>
                  )}
                </div>
              ))}

              {!quizSubmitted ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={Object.keys(selectedAnswers).length < questions.length}
                    onClick={submitQuiz}
                    className="btn-primary px-5 py-2.5 text-xs disabled:opacity-50"
                  >
                    Grade &amp; Update SM-2 Schedule
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border-2 border-ink-border bg-pop-mint p-4 text-[#18181B] flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-6 w-6" weight="bold" />
                    <div>
                      <p className="text-sm font-bold">
                        Score: {quizSubmitted.score}/{quizSubmitted.total} · Mastery now{" "}
                        {quizSubmitted.masteryScore}%
                      </p>
                      <p className="font-mono text-xs font-semibold">
                        Next SM-2 review in {quizSubmitted.intervalDays} day(s) (
                        {formatRelativeDate(quizSubmitted.nextReviewAt)})
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQuestions([]);
                      setQuizSubmitted(null);
                    }}
                    className="btn-secondary px-3.5 py-1.5 text-xs"
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Colorful Neo-Brutalist KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="brutal-card bg-pop-sky p-5 flex items-center justify-center">
          <ReadinessGauge score={data.readinessScore} />
        </div>
        <div className="brutal-card bg-accent p-5 text-[#18181B] flex flex-col justify-between">
          <span className="text-xs font-bold uppercase flex items-center gap-1.5">
            <Flame className="h-4 w-4" weight="bold" /> Study Streak
          </span>
          <div className="mt-3">
            <p className="font-display text-4xl font-bold">{data.streakDays}d</p>
            <p className="mt-1 text-xs font-semibold">
              {formatMinutes(data.totalMinutes)} logged total
            </p>
          </div>
        </div>
        <div className="brutal-card bg-pop-coral p-5 text-[#18181B] flex flex-col justify-between">
          <span className="text-xs font-bold uppercase flex items-center gap-1.5">
            <Brain className="h-4 w-4" weight="bold" /> Review Queue
          </span>
          <div className="mt-3">
            <p className="font-display text-4xl font-bold">{data.dueReviews.length}</p>
            <p className="mt-1 text-xs font-semibold">Topics due for recall</p>
          </div>
        </div>
        <div className="brutal-card bg-pop-mint p-5 text-[#18181B] flex flex-col justify-between">
          <span className="text-xs font-bold uppercase">Quiz Accuracy</span>
          <div className="mt-3">
            <p className="font-display text-4xl font-bold">{data.avgQuizPct}%</p>
            <p className="mt-1 text-xs font-semibold">Across graded diagnostics</p>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="brutal-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-ink">Mastery Radar</h2>
            <span className="font-mono text-xs font-medium text-muted">Current vs 85% target</span>
          </div>
          <div className="h-72 w-full">
            {data.radarData.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-xl border-2 border-dashed border-ink-border bg-canvas p-6 text-center text-xs font-medium text-muted">
                Take a diagnostic quiz above or discuss topics with the Tutor to populate your
                Mastery Radar.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={data.radarData}>
                  <PolarGrid stroke="var(--border-soft)" />
                  <PolarAngleAxis
                    dataKey="topic"
                    tick={{ fill: "var(--text-muted)", fontSize: 11 }}
                  />
                  <Radar
                    name="Target"
                    dataKey="target"
                    stroke="#7AE5B8"
                    fill="#7AE5B8"
                    fillOpacity={0.18}
                    strokeDasharray="4 4"
                  />
                  <Radar
                    name="Mastery"
                    dataKey="mastery"
                    stroke="#18181B"
                    fill="#FFD13B"
                    fillOpacity={0.55}
                  />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="brutal-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-ink">Learning Velocity</h2>
            <span className="font-mono text-xs font-medium text-muted">Weekly focus minutes</span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.velocity}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-soft)" />
                <XAxis dataKey="week" tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                <YAxis tick={{ fill: "var(--text-muted)", fontSize: 11 }} />
                <Tooltip />
                <Bar
                  dataKey="minutes"
                  name="Minutes"
                  fill="#9EC5FF"
                  stroke="#18181B"
                  strokeWidth={2}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Heatmap & Weak Spots */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 brutal-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-ink">56-Day Consistency</h2>
            <span className="font-mono text-xs text-muted">Daily focus</span>
          </div>
          <div className="grid grid-cols-8 gap-1.5">
            {data.heatmap.map((cell) => {
              const intensity =
                cell.minutes === 0
                  ? "bg-canvas"
                  : cell.minutes < 30
                    ? "bg-pop-mint/50"
                    : cell.minutes < 60
                      ? "bg-pop-mint"
                      : "bg-accent";
              return (
                <div
                  key={cell.date}
                  title={`${cell.date}: ${cell.minutes} mins`}
                  className={`aspect-square rounded border-2 border-ink-border/80 ${intensity}`}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2 font-mono text-xs font-bold text-muted">
            <span>Less</span>
            <span className="h-3.5 w-3.5 rounded border-2 border-ink-border bg-canvas" />
            <span className="h-3.5 w-3.5 rounded border-2 border-ink-border bg-pop-mint/50" />
            <span className="h-3.5 w-3.5 rounded border-2 border-ink-border bg-pop-mint" />
            <span className="h-3.5 w-3.5 rounded border-2 border-ink-border bg-accent" />
            <span>More</span>
          </div>
        </div>

        <div className="lg:col-span-7 brutal-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-ink flex items-center gap-2">
              <Warning className="h-5 w-5 text-pop-coral" weight="bold" />
              Weak Spots &amp; Due Reviews
            </h2>
            <span className="font-mono text-xs text-muted">Lowest mastery first</span>
          </div>

          <div className="space-y-2.5">
            {data.weakSpots.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-ink-border bg-canvas p-6 text-center text-xs font-medium text-muted">
                No weak or overdue topics yet. Start a quiz on any subject above to begin SM-2
                tracking.
              </div>
            ) : (
              data.weakSpots.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border-2 border-ink-border bg-canvas px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-ink">{item.topic}</span>
                      <span className="rounded-full border border-ink-border bg-pop-sky px-2 py-0.5 text-xs font-bold text-[#18181B]">
                        {item.category}
                      </span>
                    </div>
                    <p className="mt-0.5 font-mono text-xs text-muted">
                      Mastery {item.masteryScore}% · Interval {item.intervalDays}d · Due{" "}
                      {formatRelativeDate(item.nextReviewAt)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => startQuiz(item.topic)}
                    className="btn-primary inline-flex shrink-0 items-center gap-1.5 px-3.5 py-2 text-xs"
                  >
                    <Play className="h-3.5 w-3.5" weight="bold" />
                    Run SM-2 Quiz
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
