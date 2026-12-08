"use client";

import { BellSimple, EnvelopeSimple, FloppyDisk, PaperPlaneRight } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Skeleton } from "@/components/ui/Skeleton";

interface Prefs {
  email: string;
  dailyEnabled: boolean;
  dailyHour: number;
  streakWarningEnabled: boolean;
  spacedRepetitionEnabled: boolean;
  weeklyDigestEnabled: boolean;
  timezone: string;
}

export default function RemindersSettingsPage() {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [resendConfigured, setResendConfigured] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/reminders")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.preferences) {
          setPrefs(d.preferences);
          setResendConfigured(Boolean(d.resendConfigured));
        }
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!prefs) return;
    setSaving(true);
    setSavedMsg(null);
    const res = await fetch("/api/reminders", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    });
    setSaving(false);
    if (res.ok) setSavedMsg("Saved!");
  }

  async function handleTestEmail() {
    setTestResult("Rendering briefing...");
    const res = await fetch("/api/reminders", { method: "POST" });
    const data = await res.json();
    setTestResult(data.message);
    if (data.html) setPreviewHtml(data.html);
  }

  if (!prefs) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-14 w-72" />
        <Skeleton className="h-80 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b-2 border-ink-border pb-5">
        <span className="inline-block rounded-full border-2 border-ink-border bg-pop-sky px-3 py-0.5 text-xs font-bold text-[#18181B]">
          Scheduler Agent
        </span>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink">
          Email Reminders &amp; Briefings
        </h1>
        <p className="mt-1 text-sm text-muted">
          Automated Resend briefings driven by your SM-2 due queue and daily streak.
          {!resendConfigured && " Add RESEND_API_KEY in .env.local to deliver live emails."}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSave} className="lg:col-span-6 brutal-card p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Delivery Email</label>
              <input
                type="email"
                required
                value={prefs.email}
                onChange={(e) => setPrefs({ ...prefs, email: e.target.value })}
                className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-sm text-ink outline-none"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-ink">Daily Hour (UTC)</label>
              <select
                value={prefs.dailyHour}
                onChange={(e) => setPrefs({ ...prefs, dailyHour: Number(e.target.value) })}
                className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3 py-2 text-sm font-semibold text-ink"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}:00 UTC
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2.5 border-t-2 border-ink-border/15 pt-4">
            {(
              [
                {
                  key: "dailyEnabled",
                  title: "Daily Study Reminder",
                  desc: "Summary of focus goal and today's priority topic.",
                },
                {
                  key: "spacedRepetitionEnabled",
                  title: "SM-2 Due Review Alerts",
                  desc: "Notify when spaced-repetition concepts cross their interval.",
                },
                {
                  key: "streakWarningEnabled",
                  title: "Streak Preservation Alert",
                  desc: "Evening nudge if no study session has been logged.",
                },
                {
                  key: "weeklyDigestEnabled",
                  title: "Weekly Telemetry Digest",
                  desc: "Recap of study hours, quiz accuracy, and mastery gains.",
                },
              ] as const
            ).map((item) => (
              <label
                key={item.key}
                className="flex items-start justify-between gap-4 rounded-xl border-2 border-ink-border bg-canvas p-3.5 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-ink">{item.title}</p>
                  <p className="text-xs text-muted">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={prefs[item.key]}
                  onChange={(e) => setPrefs({ ...prefs, [item.key]: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-[#18181B]"
                />
              </label>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs"
            >
              <FloppyDisk className="h-4 w-4" weight="bold" />
              {saving ? "Saving..." : "Save Preferences"}
            </button>
            <button
              type="button"
              onClick={handleTestEmail}
              className="btn-secondary inline-flex items-center gap-2 px-4 py-2 text-xs"
            >
              <PaperPlaneRight className="h-4 w-4" weight="bold" />
              Send / Preview Test
            </button>
            {savedMsg && (
              <span className="rounded-full border-2 border-ink-border bg-pop-mint px-2.5 py-0.5 text-xs font-bold text-[#18181B]">
                {savedMsg}
              </span>
            )}
          </div>
        </form>

        <section className="lg:col-span-6 brutal-card p-6 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-ink">
              <EnvelopeSimple className="h-4 w-4" weight="bold" />
              Rendered Email Preview
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-muted">
              <BellSimple className="h-3.5 w-3.5" weight="bold" /> /api/cron/reminders
            </span>
          </div>

          {testResult && (
            <p className="rounded-lg border-2 border-ink-border bg-pop-sky/40 px-3 py-2 text-xs font-semibold text-ink">
              {testResult}
            </p>
          )}

          {previewHtml ? (
            <div
              className="rounded-xl border-2 border-ink-border overflow-hidden"
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          ) : (
            <div className="rounded-xl border-2 border-dashed border-ink-border bg-canvas p-10 text-center text-xs font-medium text-muted">
              Click Send / Preview Test to inspect the live HTML email generated from your SM-2
              queue and streak.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
