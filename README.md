# Axiom — Cognitive Study Studio

Axiom is a full-stack AI study workspace built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Drizzle ORM + Neon PostgreSQL**, **Better Auth**, **Vercel Blob**, and the **Vercel AI SDK (Groq)**.

## Key Features

- **Memory-Aware Socratic Tutor (`/workspace`)**: Streaming AI tutoring with automatic long-term memory extraction, thread history, slash commands (`/quiz`, `/resources`, `/plan`), `⌘K` command palette, and live study telemetry sidebar.
- **Cited PDF Research Studio (`/pdf`)**: Upload PDFs (stored via Vercel Blob in production or `./uploads` locally), extract per-page passages with `unpdf`, retrieve passages with hybrid search (BM25 keyword + pgvector semantic candidates, ordered by a cross-encoder reranker), and click `[p. X]` badges to jump straight to source pages.
- **SM-2 Spaced Repetition & Telemetry (`/insights`)**: AI-generated diagnostic quizzes graded with the SuperMemo SM-2 algorithm, alongside an exam readiness gauge, mastery radar chart, 56-day study heatmap, weekly velocity chart, and interactive **Concept Knowledge Graph** (`/insights/knowledge-graph`).
- **Study Plans, Resources, Notes, Timer & Briefings**: Structured exam roadmaps (`/study-plan`), web/AI resource curation (`/resources`), Markdown notes with live preview (`/notes`), global Pomodoro focus timer (`/timer`), and daily reminder emails via Resend (`/settings/reminders` & `/api/cron/reminders`).
- **Authentication**: Email/password sign-up and Google OAuth backed by Better Auth + Neon PostgreSQL.

## Tech Stack

- **Framework**: Next.js 16.5 (App Router, Turbopack), React 19, TypeScript
- **Styling & UI**: Tailwind CSS v4, Phosphor Icons, Recharts, Framer Motion, `cmdk`
- **Database & Auth**: Neon PostgreSQL (`@neondatabase/serverless`), Drizzle ORM, Better Auth
- **AI & Search**: Vercel AI SDK (`ai`, `@ai-sdk/react`, `@ai-sdk/groq`), Tavily (`@tavily/core`)
- **Storage & Email**: Vercel Blob (`@vercel/blob`), `unpdf`, Resend

## Local Setup

1. Install dependencies:

```bash
pnpm install
```

2. Copy `.env.example` to `.env.local` and configure your environment variables:

```bash
cp .env.example .env.local
```

Required variables:
- `DATABASE_URL` — Neon PostgreSQL connection string
- `BETTER_AUTH_SECRET` — random 32+ character secret
- `BETTER_AUTH_URL` — `http://localhost:3000` locally (or your Vercel URL in production)
- `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_FAST_MODEL` — Groq API credentials

Optional integrations:
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` — Google OAuth (authorized redirect URI: `<BETTER_AUTH_URL>/api/auth/callback/google`)
- `BLOB_READ_WRITE_TOKEN` — Vercel Blob token for cloud PDF binary storage (falls back to `./uploads` locally)
- `CLOUDFLARE_ACCOUNT_ID` & `CLOUDFLARE_API_TOKEN` — Workers AI embeddings and reranking for hybrid PDF search (falls back to keyword search without them)
- `TAVILY_API_KEY` — live web search for Resource Curator
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `CRON_SECRET` — daily SM-2 email reminders

3. Push the Drizzle schema to Neon PostgreSQL and start the dev server:

```bash
pnpm db:push
pnpm dev
```

Open `http://localhost:3000`.

## Scripts & Verification

```bash
pnpm lint               # ESLint checks
pnpm exec tsc --noEmit  # TypeScript type checking
pnpm test               # Vitest unit tests (SM-2 & PDF RAG chunker/formatter)
pnpm build              # Production Next.js build
```
