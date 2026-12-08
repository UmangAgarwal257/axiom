# Axiom — Cognitive Study Studio

An AI-powered study workbench built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Drizzle ORM (SQLite / libsql)**, **Better Auth**, and **Vercel AI SDK (Groq)**.

## Features

- **Socratic AI Tutor & Persistent Memory**: Streaming AI chat with persistent user memories, slash commands (`/quiz`, `/resources`, `/plan`), `⌘K` command palette, and live Context Inspector.
- **Split-Pane PDF Studio (RAG)**: Upload PDFs, extract per-page text with `unpdf`, retrieve relevant passages, and click `[p. X]` citations to jump directly to the source page.
- **SM-2 Spaced Repetition & Quizzes**: AI-generated diagnostic quizzes that grade answers and update topic mastery, ease factors, and next review dates via SuperMemo SM-2.
- **Learning Insights & Knowledge Graph**: Exam readiness gauge, mastery radar chart, 56-day consistency heatmap, weekly velocity chart, weak-spot detection, and interactive prerequisite graph.
- **Study Plans, Resources, Notes & Pomodoro Timer**: Exam roadmaps with checkable milestones, Tavily/AI resource curation, Markdown notes with live preview, global Pomodoro focus timer, and Resend email briefings (`/api/cron/reminders`).
- **Authentication**: Google OAuth + email/password registration and sessions powered by Better Auth + Drizzle ORM.

## Quick Start

```bash
pnpm install
pnpm db:push
pnpm dev
```

Add `GROQ_API_KEY` (and `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` for Google OAuth, plus optional `TAVILY_API_KEY`, `RESEND_API_KEY`) to `.env.local`, then open `http://localhost:3000`.
For Google Cloud Console OAuth, set the authorized redirect URI to `http://localhost:3000/api/auth/callback/google`.

## Verification

```bash
pnpm test
pnpm build
```
