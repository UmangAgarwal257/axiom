# Axiom

AI study workspace that answers questions about your PDFs with page citations, tutors you with long-term memory, and schedules reviews with SM-2 spaced repetition.

**Live:** [axiom-mu-red.vercel.app](https://axiom-mu-red.vercel.app)

<!-- Demo video and screenshots go here -->

## Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                     Next.js 16 (App Router, React 19)                │
│                                                                      │
│  Tutor  │  PDF Studio  │  Insights  │  Study Plan  │  Notes  │  Timer │
└───────────────────────────────┬──────────────────────────────────────┘
                                │  Route handlers (Vercel Functions, sin1)
                                │  Better Auth sessions
        ┌──────────────┬────────┴───────┬────────────────┬─────────────┐
        ▼              ▼                ▼                ▼             ▼
 ┌─────────────┐ ┌────────────┐ ┌───────────────┐ ┌─────────────┐ ┌─────────┐
 │ Neon        │ │ Vercel     │ │ Groq          │ │ Cloudflare  │ │ Tavily  │
 │ Postgres    │ │ Blob       │ │ gpt-oss-120b  │ │ Workers AI  │ │ web     │
 │ + pgvector  │ │ PDF files  │ │ gpt-oss-20b   │ │ embeddings, │ │ search  │
 │ (Drizzle)   │ │            │ │               │ │ reranker    │ │         │
 └─────────────┘ └────────────┘ └───────────────┘ └─────────────┘ └─────────┘
```

### PDF question answering

```
Upload    browser ──► Vercel Blob (direct, up to 15 MB) ──► unpdf: text per page
          ──► 850-char chunks with 150-char overlap ──► Postgres
          ──► after the response: Qwen3 embeddings into pgvector + AI summary

Question  BM25 keyword top 20  ∪  pgvector cosine top 20
          ──► bge-reranker-base cross-encoder ──► top 5 passages
          ──► gpt-oss-120b answers only from them, citing [p. N]
          ──► click a citation to jump the PDF viewer to that page
```

Each step falls back instead of failing. If the query embedding fails, the reranker orders BM25's candidates alone. If reranking fails, or Cloudflare isn't configured, BM25's own ranking is used. Passages are embedded in the background after upload, and any that are missing (for example in documents uploaded before hybrid search existed) are filled in on the document's next question.

## Evaluation

I measured retrieval and answer quality on 47 hand-labeled questions over two openly licensed textbooks: *Building Financial Software on Solana* (315 pages) and OpenStax *Introduction to Python Programming* (397 pages), 1,845 passages in total. 22 questions reuse the book's wording and 25 are paraphrased, the way a student would actually ask. Each question is labeled with every page that contains its answer.

**Retrieval** (is an answer page among the 5 passages the model sees?):

| Method | Recall@5 | Recall@5, paraphrased | MRR |
|---|---|---|---|
| BM25 keyword search (before) | 83.0% | 72.0% | 0.691 |
| Vector search only | 78.7% | 68.0% | 0.605 |
| BM25 + vector, reciprocal rank fusion | 80.9% | 72.0% | 0.674 |
| BM25 + cross-encoder reranker | 87.2% | 80.0% | 0.761 |
| **BM25 ∪ vector + cross-encoder reranker (shipped)** | **95.7%** | **92.0%** | **0.813** |

**Answers** (production prompt and model, graded against reference answers):

| | BM25 (before) | Hybrid + reranker |
|---|---|---|
| Answer accuracy | 85.1% | **97.9%** |
| Answer accuracy, paraphrased | 80.0% | **96.0%** |
| Answers citing an answer page | 83.0% | **93.6%** |
| Answers with no citation | 4.3% | **0%** |
| Citations to a page the model was given | 100% | 100% |

Vector search alone ranked worse than BM25, and fusing their rankings didn't help. The two methods do find different pages, though: the answer page was in the union of their top 20s for every question. So the shipped design reranks that union with a cross-encoder instead of fusing rank positions. That adds about 0.7 s per question (search p95 was 0.75 s in the answer run, against about 20 ms for BM25 alone).

**Method.** Accuracy scores correct as 1, partial as 0.5 and incorrect as 0. Each answer was graded by an LLM (Claude Opus) against a written reference answer. Caveats: 47 questions is a small set, I chose the shipped design after seeing results on these same questions, and a single LLM did the grading. No parameters were tuned on this set (candidate pool of 20, top 5 passages).

## Features

- **Cited PDF Studio**: upload a PDF, ask questions, and get answers built only from retrieved passages, with clickable `[p. N]` citations beside a split-pane viewer. Re-uploading the same file opens the existing copy (SHA-256 match) instead of indexing it again.
- **Memory-aware tutor**: streaming Socratic tutor that saves goals, weak spots and preferences as long-term memories after each exchange, with thread history, `/quiz`, `/resources` and `/plan` commands, and a `⌘K` command palette.
- **SM-2 insights**: AI-generated diagnostic quizzes graded into SuperMemo SM-2 review intervals, plus an exam-readiness gauge, mastery radar, 56-day study heatmap, weekly velocity and weak-spot queue.
- **Study plans**: turn an exam date and a daily time budget into weekly milestones you can check off.
- **Resource Curator**: Tavily web search for articles, papers and videos on a topic, saved to your library.
- **Notes and focus timer**: Markdown notes with live preview, and a Pomodoro timer whose sessions feed the streak and heatmap.
- **Auth**: email/password and Google OAuth via Better Auth.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Recharts, Framer Motion, cmdk, Zustand |
| Backend | Next.js route handlers on Vercel Functions, `after()` for background work, Zod |
| Database | Neon Postgres, pgvector, Drizzle ORM |
| Auth | Better Auth (email/password, Google OAuth) |
| LLMs | Vercel AI SDK with Groq (`gpt-oss-120b`, `gpt-oss-20b`) |
| Retrieval | BM25, Cloudflare Workers AI (`qwen3-embedding-0.6b`, `bge-reranker-base`), pgvector |
| Files | Vercel Blob (direct browser uploads), unpdf |
| Search | Tavily |
| Testing | Vitest |

## Setup

### Prerequisites

- Node.js 20+ and pnpm
- A Neon Postgres database with pgvector enabled (`CREATE EXTENSION IF NOT EXISTS vector;` in the Neon SQL editor)
- A Groq API key

### 1. Install

```bash
git clone https://github.com/UmangAgarwal257/axiom
cd axiom
pnpm install
```

### 2. Environment variables

```bash
cp .env.example .env.local
```

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | yes | Neon Postgres connection string |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | yes | Session signing; `http://localhost:3000` locally |
| `GROQ_API_KEY` | yes | Tutor, quizzes, study plans and PDF answers |
| `GROQ_MODEL`, `GROQ_FAST_MODEL` | no | Override the default models |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | no | Embeddings and reranking; BM25 only without them |
| `BLOB_READ_WRITE_TOKEN` | no | PDF storage; falls back to `./uploads` locally |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | no | Google sign-in (redirect URI `<BETTER_AUTH_URL>/api/auth/callback/google`) |
| `TAVILY_API_KEY` | no | Resource Curator web search |

### 3. Run

```bash
pnpm db:push   # create the tables in Neon
pnpm dev       # http://localhost:3000
```

### Checks

```bash
pnpm lint
pnpm exec tsc --noEmit
pnpm test
pnpm build
```

## Project Structure

```
axiom/
├── src/
│   ├── app/
│   │   ├── (auth)/            # Sign-in and registration
│   │   ├── (studio)/          # Tutor, PDF Studio, Insights, Study Plan, Resources, Notes, Timer
│   │   └── api/               # Route handlers (PDF upload and chat, tutor, quiz, insights, ...)
│   ├── components/            # UI by feature, plus shared ProseText renderer
│   ├── db/                    # Drizzle schema and client
│   ├── lib/
│   │   ├── rag.ts             # Chunking and BM25
│   │   ├── embeddings.ts      # Workers AI embeddings
│   │   ├── chunk-embeddings.ts# pgvector search and background backfill
│   │   ├── rerank.ts          # Cross-encoder reranking
│   │   ├── retrieval.ts       # Hybrid retrieval with fallbacks
│   │   ├── pdf-answer.ts      # Answer prompt and citation parsing
│   │   └── sm2.ts             # SM-2 scheduling and readiness score
│   └── store/                 # Zustand timer store
└── vercel.json                # Function region
```

---

Built by [Umang Agarwal](https://github.com/UmangAgarwal257)
