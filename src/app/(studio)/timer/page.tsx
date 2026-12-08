"use client";

import { ArrowCounterClockwise, Check, Flame, Pause, Play } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { formatMinutes } from "@/lib/utils";
import { MODE_DURATIONS, type TimerMode, useTimerStore } from "@/store/timerStore";

interface SessionLog {
  id: string;
  topic: string;
  durationMinutes: number;
  mode: string;
  completedAt: string;
}

export default function TimerPage() {
  const {
    mode,
    topic,
    secondsLeft,
    running,
    customFocusMinutes,
    setMode,
    setTopic,
    setCustomFocusMinutes,
    start,
    pause,
    reset,
  } = useTimerStore();

  const [sessions, setSessions] = useState<SessionLog[]>([]);
  const [todayMinutes, setTodayMinutes] = useState(0);
  const [streakDays, setStreakDays] = useState(0);
  const [loggedFlash, setLoggedFlash] = useState(false);

  const loadStats = useCallback(async () => {
    const res = await fetch("/api/study-sessions");
    if (res.ok) {
      const data = await res.json();
      setSessions(data.sessions ?? []);
      setTodayMinutes(data.todayMinutes ?? 0);
      setStreakDays(data.streakDays ?? 0);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/study-sessions")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setSessions(data.sessions ?? []);
          setTodayMinutes(data.todayMinutes ?? 0);
          setStreakDays(data.streakDays ?? 0);
        }
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, []);

  async function logCompleteSprint() {
    const mins = mode === "focus" ? customFocusMinutes : Math.round(MODE_DURATIONS[mode] / 60);
    const res = await fetch("/api/study-sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic: topic.trim() || "Focused Study",
        durationMinutes: mins,
        mode: "pomodoro",
      }),
    });
    if (res.ok) {
      setLoggedFlash(true);
      setTimeout(() => setLoggedFlash(false), 2500);
      reset();
      await loadStats();
    }
  }

  const totalSeconds = mode === "focus" ? customFocusMinutes * 60 : MODE_DURATIONS[mode];
  const progress = Math.max(0, Math.min(1, 1 - secondsLeft / Math.max(1, totalSeconds)));
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-ink-border pb-5">
        <span className="inline-block rounded-full border-2 border-ink-border bg-accent px-3 py-0.5 text-xs font-bold text-[#18181B]">
          Deep Work
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
          Pomodoro Focus Timer
        </h1>
        <p className="mt-1 text-sm text-muted">
          Persists in the navigation rail while you switch tools and logs sprints to your streak.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 brutal-card-lg p-8 flex flex-col items-center space-y-6">
          <div className="inline-flex rounded-xl border-2 border-ink-border bg-canvas p-1 text-xs font-bold">
            {(
              [
                { id: "focus", label: "Focus" },
                { id: "shortBreak", label: "Short Break" },
                { id: "longBreak", label: "Long Break" },
              ] as Array<{ id: TimerMode; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`rounded-lg px-4 py-1.5 transition ${mode === m.id
                    ? "border-2 border-ink-border bg-accent text-[#18181B]"
                    : "text-muted hover:text-ink"
                  }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="relative flex h-60 w-60 items-center justify-center">
            <svg viewBox="0 0 200 200" className="h-full w-full -rotate-90">
              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                stroke="var(--border-soft)"
                strokeWidth="12"
              />
              <circle
                cx="100"
                cy="100"
                r="86"
                fill="none"
                stroke="#FFD13B"
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={2 * Math.PI * 86}
                strokeDashoffset={2 * Math.PI * 86 * (1 - progress)}
              />
            </svg>
            <div className="absolute text-center">
              <p className="font-mono text-5xl font-bold tracking-tight text-ink">
                {mins}:{secs}
              </p>
              <p className="mt-1 text-xs font-bold uppercase tracking-wider text-muted">
                {mode === "focus" ? "Deep Focus" : "Recovery"}
              </p>
            </div>
          </div>

          <div className="w-full max-w-sm space-y-3">
            <div className="flex gap-2">
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What are you studying?"
                className="flex-1 rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-xs font-medium text-ink outline-none"
              />
              <select
                value={customFocusMinutes}
                onChange={(e) => setCustomFocusMinutes(Number(e.target.value))}
                className="rounded-lg border-2 border-ink-border bg-canvas px-2.5 py-2 font-mono text-xs font-bold text-ink"
              >
                <option value={15}>15m</option>
                <option value={25}>25m</option>
                <option value={45}>45m</option>
                <option value={60}>60m</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {running ? (
                <button
                  type="button"
                  onClick={pause}
                  className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-xs"
                >
                  <Pause className="h-4 w-4" weight="bold" />
                  Pause
                </button>
              ) : (
                <button
                  type="button"
                  onClick={start}
                  className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-xs"
                >
                  <Play className="h-4 w-4" weight="bold" />
                  Start
                </button>
              )}

              <button
                type="button"
                onClick={reset}
                className="btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs"
              >
                <ArrowCounterClockwise className="h-3.5 w-3.5" weight="bold" />
                Reset
              </button>

              <button
                type="button"
                onClick={logCompleteSprint}
                className="inline-flex items-center gap-1.5 rounded-lg border-2 border-ink-border bg-pop-mint px-3.5 py-2.5 text-xs font-bold text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
              >
                <Check className="h-3.5 w-3.5" weight="bold" />
                {loggedFlash ? "Logged!" : "Log Sprint"}
              </button>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="brutal-card bg-pop-sky p-5 text-[#18181B]">
              <p className="text-xs font-bold uppercase">Today&apos;s Focus</p>
              <p className="mt-1 font-display text-3xl font-bold">{formatMinutes(todayMinutes)}</p>
            </div>
            <div className="brutal-card bg-accent p-5 text-[#18181B]">
              <p className="text-xs font-bold uppercase flex items-center gap-1">
                <Flame className="h-4 w-4" weight="bold" /> Streak
              </p>
              <p className="mt-1 font-display text-3xl font-bold">{streakDays}d</p>
            </div>
          </div>

          <div className="brutal-card p-5 space-y-3">
            <h2 className="font-display text-lg font-bold text-ink">Recent Sessions</h2>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {sessions.length === 0 ? (
                <p className="rounded-lg border-2 border-dashed border-ink-border bg-canvas p-4 text-center text-xs text-muted">
                  No focus sprints logged yet. Start the timer or click Log Sprint after studying.
                </p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border-2 border-ink-border bg-canvas px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-ink">{s.topic}</p>
                      <p className="text-[11px] text-muted">
                        {new Date(s.completedAt).toLocaleDateString()} · {s.mode}
                      </p>
                    </div>
                    <span className="rounded-full border border-ink-border bg-pop-mint px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#18181B]">
                      {s.durationMinutes}m
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
