"use client";

import {
  BellSimple,
  BookmarkSimple,
  CalendarCheck,
  ChartBar,
  ChatCircleText,
  Clock,
  FileText,
  GitBranch,
  List,
  NotePencil,
  SignOut,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CommandPalette } from "@/components/studio/CommandPalette";
import { AxiomMark } from "@/components/ui/AxiomMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { signOut } from "@/lib/auth-client";
import { useTimerStore } from "@/store/timerStore";

const NAV_ITEMS = [
  { href: "/workspace", label: "Tutor", icon: ChatCircleText },
  { href: "/pdf", label: "PDF Studio", icon: FileText },
  { href: "/insights", label: "Insights", icon: ChartBar },
  { href: "/insights/knowledge-graph", label: "Knowledge Graph", icon: GitBranch },
  { href: "/study-plan", label: "Study Plan", icon: CalendarCheck },
  { href: "/resources", label: "Resources", icon: BookmarkSimple },
  { href: "/notes", label: "Notes", icon: NotePencil },
  { href: "/timer", label: "Focus Timer", icon: Clock },
  { href: "/settings/reminders", label: "Notifications", icon: BellSimple },
];

export function StudioShell({
  user,
  children,
}: {
  user: { id: string; name: string; email: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { running, secondsLeft, topic, tick, reset } = useTimerStore();

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const finished = tick();
      if (finished) {
        fetch("/api/study-sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic, durationMinutes: 25, mode: "pomodoro" }),
        }).catch(() => {});
        reset();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [running, tick, reset, topic]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  async function handleSignOut() {
    await signOut();
    router.push("/signin");
    router.refresh();
  }

  const isNavActive = (href: string) => {
    if (href === "/insights") return pathname === "/insights";
    return pathname === href || (href !== "/workspace" && pathname.startsWith(href));
  };

  const RailBody = (
    <div className="flex h-full flex-col justify-between bg-rail border-r-2 border-ink-border p-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <Link href="/workspace" className="inline-flex items-center gap-2.5">
            <AxiomMark className="h-8 w-8" />
            <span className="font-display text-lg font-bold tracking-tight text-ink">
              Axiom
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden btn-secondary p-1"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" weight="bold" />
          </button>
        </div>

        <CommandPalette />

        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
                  active
                    ? "border-2 border-ink-border bg-accent text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
                    : "border-2 border-transparent text-muted hover:bg-rail-hover hover:text-ink"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" weight="bold" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t-2 border-ink-border pt-4">
        {running && (
          <Link
            href="/timer"
            onClick={() => setMobileOpen(false)}
            className="flex items-center justify-between rounded-lg border-2 border-ink-border bg-pop-mint px-3 py-2 text-xs font-bold text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
          >
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#18181B] animate-pulse" />
              Focus
            </span>
            <span className="font-mono">
              {mins}:{secs}
            </span>
          </Link>
        )}

        <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-ink-border bg-surface p-2.5 shadow-[2px_2px_0px_var(--border-ink)]">
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-ink">{user.name}</p>
            <p className="truncate text-[10px] text-muted">{user.email}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <ThemeToggle className="!h-7 !w-7" />
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="btn-secondary inline-flex h-7 w-7 items-center justify-center text-ink hover:bg-pop-coral hover:text-[#18181B]"
            >
              <SignOut className="h-3.5 w-3.5" weight="bold" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] bg-canvas flex flex-col lg:flex-row">
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-[100dvh]">{RailBody}</aside>

      <header className="lg:hidden sticky top-0 z-40 flex h-14 items-center justify-between border-b-2 border-ink-border bg-rail px-4">
        <Link href="/workspace" className="inline-flex items-center gap-2">
          <AxiomMark className="h-7 w-7" />
          <span className="font-display text-base font-bold text-ink">Axiom</span>
        </Link>
        <div className="flex items-center gap-2">
          {running && (
            <Link
              href="/timer"
              className="rounded-lg border-2 border-ink-border bg-pop-mint px-2.5 py-1 font-mono text-xs font-bold text-[#18181B]"
            >
              {mins}:{secs}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="btn-secondary p-1.5"
            aria-label="Open navigation"
          >
            <List className="h-4 w-4" weight="bold" />
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{RailBody}</div>
          <div className="flex-1 bg-black/40" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      <main className="flex-1 min-w-0 px-4 py-5 sm:px-7 sm:py-6">
        <div className="mx-auto max-w-[1280px]">{children}</div>
      </main>
    </div>
  );
}
