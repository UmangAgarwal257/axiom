import {
  ArrowRight,
  BellSimple,
  BookmarkSimple,
  CalendarCheck,
  ChartBar,
  ChatCircleText,
  Clock,
  FileText,
  GitBranch,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import { EditorialFaq } from "@/components/marketing/EditorialFaq";
import { InteractivePreview } from "@/components/marketing/InteractivePreview";
import { AxiomMark } from "@/components/ui/AxiomMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { getSessionUser } from "@/lib/session";

const FEATURES = [
  {
    icon: ChatCircleText,
    color: "bg-accent",
    title: "Memory-Aware Socratic Tutor",
    desc: "Streaming explanations backed by persistent memories, weak-spot context, and /quiz, /resources, and /plan commands.",
  },
  {
    icon: FileText,
    color: "bg-pop-sky",
    title: "Split-Pane PDF Studio",
    desc: "Upload textbooks or lecture slides, interrogate indexed pages, and click [p. X] badges to jump straight to the source.",
  },
  {
    icon: ChartBar,
    color: "bg-pop-mint",
    title: "SM-2 Insights & Telemetry",
    desc: "Track exam readiness, mastery radar, 56-day study consistency heatmaps, and weekly learning velocity.",
  },
  {
    icon: GitBranch,
    color: "bg-pop-coral",
    title: "Concept Knowledge Graph",
    desc: "Interactive prerequisite graph color-coded by SM-2 mastery so shaky foundations stand out before exam week.",
  },
  {
    icon: CalendarCheck,
    color: "bg-pop-lilac",
    title: "AI Exam Study Plans",
    desc: "Turn any exam date and daily study budget into checkable weekly milestones saved directly to your workspace.",
  },
  {
    icon: Clock,
    color: "bg-pop-cream",
    title: "Timer, Notes, Resources & Briefings",
    desc: "Persistent Pomodoro sprints, Markdown notes, Tavily-curated reading links, and automated Resend email digests.",
  },
];

const MARQUEE_ITEMS = [
  "Socratic AI Tutor",
  "SM-2 Spaced Repetition",
  "Page-Cited PDF RAG",
  "Concept Knowledge Graph",
  "Pomodoro Streak Timer",
  "Markdown Study Notes",
  "Exam Roadmap Builder",
  "Resend Email Briefings",
];

export default async function LandingPage() {
  const user = await getSessionUser();

  return (
    <div className="min-h-[100dvh] bg-canvas text-body">
      {/* Sticky Neo-Brutalist Header */}
      <header className="sticky top-0 z-40 border-b-2 border-ink-border bg-canvas/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <AxiomMark className="h-8 w-8" />
            <span className="font-display text-xl font-bold tracking-tight text-ink">Axiom</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-ink">
            <a href="#preview" className="hover:underline underline-offset-4">
              Preview
            </a>
            <a href="#features" className="hover:underline underline-offset-4">
              Features
            </a>
            <a href="#faq" className="hover:underline underline-offset-4">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Link href="/workspace" className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm">
                <span>Open Studio</span>
                <ArrowRight className="h-4 w-4" weight="bold" />
              </Link>
            ) : (
              <>
                <Link href="/signin" className="btn-secondary px-3.5 py-2 text-xs sm:text-sm">
                  Sign in
                </Link>
                <Link href="/register" className="btn-primary hidden sm:inline-flex px-4 py-2 text-xs sm:text-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-14 pb-16 sm:pt-20 sm:pb-20">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border-2 border-ink-border bg-pop-sky px-4 py-1 text-xs font-bold text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]">
              Multi-Agent Study Studio · SM-2 + Cited PDF RAG
            </span>

            <h1 className="font-display text-4xl sm:text-6xl font-bold leading-[1.06] tracking-tight text-ink">
              Learn faster and{" "}
              <span className="inline-block rounded-lg border-2 border-ink-border bg-accent px-2.5 py-0.5 text-[#18181B] shadow-[3px_3px_0px_var(--border-ink)]">
                actually retain it
              </span>{" "}
              before exam day.
            </h1>

            <p className="mx-auto max-w-2xl text-base sm:text-lg text-muted">
              Axiom combines a memory-grounded AI tutor, page-cited PDF research studio, SuperMemo
              SM-2 spaced repetition, and weekly exam plans in one workspace.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              {user ? (
                <Link href="/workspace" className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm">
                  <span>Go to Workspace</span>
                  <ArrowRight className="h-4 w-4" weight="bold" />
                </Link>
              ) : (
                <>
                  <Link href="/register" className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm">
                    <span>Create Free Account</span>
                    <ArrowRight className="h-4 w-4" weight="bold" />
                  </Link>
                  <Link href="/signin" className="btn-secondary px-5 py-2.5 text-sm">
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Interactive Product Stage */}
          <div id="preview" className="mt-14">
            <InteractivePreview />
          </div>
        </section>

        {/* Kinetic Marquee Band */}
        <div className="overflow-hidden border-y-2 border-ink-border bg-accent py-3 text-[#18181B]">
          <div className="animate-marquee flex items-center gap-8 font-display text-sm font-bold uppercase tracking-wide">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-3 shrink-0">
                <span className="h-2 w-2 rounded-full bg-[#18181B]" />
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* Tactile Feature Grid */}
        <section id="features" className="mx-auto max-w-6xl px-4 sm:px-6 py-20 space-y-12">
          <div className="max-w-2xl space-y-2">
            <span className="inline-block rounded-full border-2 border-ink-border bg-pop-mint px-3 py-0.5 text-xs font-bold text-[#18181B]">
              Core Modules
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink">
              Every study loop wired together
            </h2>
            <p className="text-base text-muted">
              Reading PDFs feeds your notes, quizzes drive your SM-2 schedule, and weak spots shape
              your tutor and study plan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="brutal-card brutal-card-hover p-6 space-y-4">
                  <div
                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl border-2 border-ink-border ${f.color} text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]`}
                  >
                    <Icon className="h-5 w-5" weight="bold" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-ink">{f.title}</h3>
                  <p className="text-sm leading-relaxed text-muted">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA Card */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
          <div className="brutal-card-lg bg-pop-sky p-8 sm:p-10 text-[#18181B] flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                <BookmarkSimple className="h-4 w-4" weight="bold" />
                <BellSimple className="h-4 w-4" weight="bold" />
                <span>Ready To Study</span>
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight">
                Upload your first PDF, generate a study roadmap, and start tracking mastery.
              </h2>
            </div>
            <Link
              href={user ? "/workspace" : "/register"}
              className="btn-primary inline-flex shrink-0 items-center gap-2 px-5 py-3 text-sm"
            >
              <span>{user ? "Open Workspace" : "Start Your Studio"}</span>
              <ArrowRight className="h-4 w-4" weight="bold" />
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 sm:px-6 pb-24 space-y-8">
          <div className="text-center space-y-2">
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink">
              Frequently Asked Questions
            </h2>
            <p className="text-sm text-muted">
              Quick answers about memory, citations, and spaced repetition.
            </p>
          </div>
          <EditorialFaq />
        </section>
      </main>

      <footer className="border-t-2 border-ink-border bg-surface py-8">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-4 px-6 text-xs font-medium text-muted">
          <div className="flex items-center gap-2 text-ink font-bold">
            <AxiomMark className="h-6 w-6" />
            <span>Axiom Study Studio</span>
          </div>
          <span>Next.js · TypeScript · Drizzle ORM · Better Auth · Groq</span>
        </div>
      </footer>
    </div>
  );
}
