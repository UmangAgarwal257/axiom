"use client";

import { useChat } from "@ai-sdk/react";
import {
  ArrowCounterClockwise,
  ArrowUpRight,
  Brain,
  FileText,
  Flame,
  PaperPlaneRight,
  Plus,
  Sparkle,
  Trash,
  WarningCircle,
} from "@phosphor-icons/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CopyButton } from "@/components/ui/CopyButton";
import { ProseText } from "@/components/ui/ProseText";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatMinutes } from "@/lib/utils";

interface ThreadSummary {
  id: string;
  title: string;
  topic: string | null;
  updatedAt: string | Date;
}

interface ContextPayload {
  streakDays: number;
  totalMinutes: number;
  readiness: number;
  dueCount: number;
  weakTopics: Array<{ id: string; topic: string; masteryScore: number }>;
  memories: Array<{ id: string; content: string; category: string }>;
  activePlanProgress: { title: string; completed: number; total: number } | null;
  documents: Array<{ id: string; title: string; totalPages: number }>;
}

function getMessageText(m: UIMessage): string {
  if (!Array.isArray(m.parts)) return "";
  return m.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
}

export function WorkbenchClient({
  initialThreads,
  initialMessages,
  initialThreadId,
  initialContext,
}: {
  initialThreads: ThreadSummary[];
  initialMessages: UIMessage[];
  initialThreadId: string;
  initialContext?: ContextPayload;
}) {
  const [threads, setThreads] = useState<ThreadSummary[]>(initialThreads);
  const [activeThreadId, setActiveThreadId] = useState<string>(initialThreadId);
  const [input, setInput] = useState("");
  const [ctx, setCtx] = useState<ContextPayload | null>(initialContext ?? null);
  const [newMemory, setNewMemory] = useState("");
  const [addingMemory, setAddingMemory] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const threadMessagesCache = useRef<Map<string, UIMessage[]>>(
    new Map([[initialThreadId, initialMessages]])
  );

  const loadContext = useCallback(async () => {
    const res = await fetch("/api/context");
    if (res.ok) setCtx(await res.json());
  }, []);

  const refreshThreads = useCallback(async () => {
    const res = await fetch("/api/tutor/threads");
    if (res.ok) {
      const data = await res.json();
      setThreads(data.threads ?? []);
    }
  }, []);

  useEffect(() => {
    if (initialContext) return;
    let cancelled = false;
    fetch("/api/context")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) setCtx(data);
      })
      .catch(() => { });
    return () => {
      cancelled = true;
    };
  }, [initialContext]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/tutor/chat",
        body: () => ({ threadId: activeThreadId }),
      }),
    [activeThreadId]
  );

  const { messages, setMessages, sendMessage, status, error, clearError, regenerate } = useChat({
    id: activeThreadId,
    messages: initialMessages,
    transport,
    onFinish: () => {
      refreshThreads();
      setTimeout(() => loadContext(), 800);
    },
  });

  const isStreaming = status === "submitted" || status === "streaming";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isStreaming]);

  async function selectThread(threadId: string) {
    clearError();
    threadMessagesCache.current.set(activeThreadId, messages);
    setActiveThreadId(threadId);
    const cached = threadMessagesCache.current.get(threadId);
    if (cached) {
      setMessages(cached);
    }
    const res = await fetch(`/api/tutor/threads/${threadId}`);
    if (res.ok) {
      const data = (await res.json()) as {
        messages: Array<{ id: string; role: "user" | "assistant"; content: string }>;
      };
      const mapped = data.messages.map((m) => ({
        id: m.id,
        role: m.role,
        parts: [{ type: "text" as const, text: m.content }],
      }));
      threadMessagesCache.current.set(threadId, mapped);
      setMessages(mapped);
    }
  }

  async function handleNewThread() {
    clearError();
    const res = await fetch("/api/tutor/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "New Study Session" }),
    });
    if (res.ok) {
      const { thread } = (await res.json()) as { thread: ThreadSummary };
      setThreads((prev) => [thread, ...prev]);
      setActiveThreadId(thread.id);
      setMessages([]);
    }
  }

  async function handleDeleteThread(id: string) {
    await fetch(`/api/tutor/threads?id=${id}`, { method: "DELETE" });
    const next = threads.filter((t) => t.id !== id);
    setThreads(next);
    if (id === activeThreadId) {
      if (next[0]) selectThread(next[0].id);
      else handleNewThread();
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    clearError();
    setInput("");
    await sendMessage({ text: trimmed });
  }

  async function handleAddMemory(e: React.FormEvent) {
    e.preventDefault();
    if (!newMemory.trim()) return;
    setAddingMemory(true);
    const res = await fetch("/api/memories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: newMemory.trim(), category: "goal" }),
    });
    if (res.ok) {
      setNewMemory("");
      await loadContext();
    }
    setAddingMemory(false);
  }

  async function handleDeleteMemory(id: string) {
    await fetch(`/api/memories?id=${id}`, { method: "DELETE" });
    await loadContext();
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 min-h-[calc(100dvh-3.5rem)] xl:h-[calc(100dvh-3.5rem)]">
      {/* Left Pane: Threads & PDFs */}
      <aside className="hidden xl:flex xl:col-span-3 brutal-card flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-ink-border bg-subtle px-4 py-3">
          <span className="text-xs font-bold text-ink">Study Threads</span>
          <button
            type="button"
            onClick={handleNewThread}
            className="btn-primary inline-flex items-center gap-1 px-2.5 py-1 text-xs"
          >
            <Plus className="h-3.5 w-3.5" weight="bold" />
            New
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
          {threads.map((thread) => {
            const active = thread.id === activeThreadId;
            return (
              <div
                key={thread.id}
                className={`group flex items-center justify-between rounded-lg border-2 px-3 py-2 text-xs font-semibold transition ${active
                  ? "border-ink-border bg-pop-sky text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
                  : "border-transparent text-muted hover:bg-subtle hover:text-ink"
                  }`}
              >
                <button
                  type="button"
                  onClick={() => selectThread(thread.id)}
                  className="flex-1 truncate text-left"
                >
                  {thread.title}
                </button>
                {threads.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteThread(thread.id)}
                    aria-label="Delete thread"
                    className="opacity-0 group-hover:opacity-100 hover:text-pastel-red-fg ml-1.5"
                  >
                    <Trash className="h-3.5 w-3.5" weight="bold" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="border-t-2 border-ink-border bg-canvas/60 p-3.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink">Course PDFs</span>
            <Link href="/pdf" className="text-xs font-bold text-ink underline underline-offset-2">
              Open All
            </Link>
          </div>
          <div className="space-y-1.5 max-h-32 overflow-y-auto">
            {(ctx?.documents ?? []).slice(0, 4).map((doc) => (
              <Link
                key={doc.id}
                href={`/pdf/${doc.id}`}
                className="flex items-center justify-between rounded-lg border-2 border-ink-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-accent/40"
              >
                <span className="flex items-center gap-2 truncate">
                  <FileText className="h-3.5 w-3.5 shrink-0" weight="bold" />
                  <span className="truncate">{doc.title}</span>
                </span>
                <span className="font-mono text-xs font-bold">{doc.totalPages}p</span>
              </Link>
            ))}
          </div>
        </div>
      </aside>

      {/* Center Pane: Socratic Tutor */}
      <section className="xl:col-span-6 min-w-0 brutal-card-lg flex flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-ink-border bg-subtle px-5 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border-2 border-ink-border bg-accent text-[#18181B]">
              <Sparkle className="h-4 w-4" weight="bold" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold text-ink">Socratic Tutor</h1>
              <p className="text-xs font-medium text-muted">
                Memory-grounded · Try /quiz, /resources, or /plan
              </p>
            </div>
          </div>
          <Link href="/insights" className="btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs">
            SM-2 Quiz
            <ArrowUpRight className="h-3.5 w-3.5" weight="bold" />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 && (
            <div className="rounded-xl border-2 border-dashed border-ink-border bg-canvas p-6 space-y-4">
              <div>
                <p className="font-display text-xl font-bold text-ink">
                  What are we mastering today?
                </p>
                <p className="mt-1 text-xs text-muted">
                  Axiom injects your saved goals, weak spots, and study history into every reply.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  "Explain KV cache memory bandwidth vs compute",
                  "/quiz Self-Attention & Transformers",
                  "/resources Distributed Consensus Raft",
                  "/plan Machine Learning Systems exam in 2 weeks",
                ].map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m) => {
            const text = getMessageText(m);
            const isUser = m.role === "user";
            if (!isUser && !text.trim()) return null;

            return (
              <div
                key={m.id}
                className={`flex min-w-0 flex-col ${isUser ? "items-end" : "items-start"}`}
              >
                <div className="mb-1 flex items-center gap-2">
                  <span className="text-xs font-bold text-muted">
                    {isUser ? "You" : "Axiom Tutor"}
                  </span>
                  {!isUser && <CopyButton text={text} />}
                </div>
                <div
                  className={`select-text min-w-0 rounded-xl border-2 border-ink-border px-4 py-3 shadow-[3px_3px_0px_var(--border-ink)] ${isUser
                    ? "max-w-[85%] bg-accent text-[#18181B] selection:bg-pop-sky selection:text-[#18181B]"
                    : "w-full max-w-[97%] bg-canvas text-body"
                    }`}
                >
                  {isUser ? (
                    <p className="text-[15px] font-semibold leading-relaxed whitespace-pre-wrap">
                      {text}
                    </p>
                  ) : (
                    <ProseText content={text} />
                  )}
                </div>
              </div>
            );
          })}

          {isStreaming && (
            <div className="space-y-2 max-w-[75%]">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-14 w-full" />
            </div>
          )}

          {error && (
            <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-ink-border bg-pastel-red-bg px-4 py-3 text-xs font-semibold text-pastel-red-fg">
              <div className="flex items-center gap-2">
                <WarningCircle className="h-4 w-4 shrink-0" weight="bold" />
                <span>{error.message || "Tutor request failed. Check your Groq API key."}</span>
              </div>
              <button
                type="button"
                onClick={() => regenerate()}
                className="inline-flex items-center gap-1 underline underline-offset-2"
              >
                <ArrowCounterClockwise className="h-3.5 w-3.5" weight="bold" />
                Retry
              </button>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSubmit} className="border-t-2 border-ink-border bg-subtle/60 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {["/quiz ", "/resources ", "/plan "].map((cmd) => (
              <button
                key={cmd}
                type="button"
                onClick={() => setInput((prev) => (prev.startsWith("/") ? prev : cmd + prev))}
                className="rounded-md border-2 border-ink-border bg-surface px-2.5 py-0.5 font-mono text-xs font-bold text-ink hover:bg-pop-sky hover:text-[#18181B]"
              >
                {cmd.trim()}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question or type /quiz <topic>..."
              className="flex-1 rounded-lg border-2 border-ink-border bg-surface px-3.5 py-2 text-sm text-ink outline-none"
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              className="btn-primary inline-flex h-10 items-center gap-1.5 px-4 text-xs disabled:opacity-50"
            >
              <PaperPlaneRight className="h-3.5 w-3.5" weight="bold" />
              Send
            </button>
          </div>
        </form>
      </section>

      {/* Right Pane: Colorful Telemetry Context Inspector */}
      <aside className="xl:col-span-3 flex flex-col gap-3.5 overflow-y-auto pr-0.5">
        {!ctx ? (
          <div className="grid grid-cols-3 gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-xl border-2 border-ink-border bg-pop-sky p-3 text-[#18181B] shadow-[3px_3px_0px_var(--border-ink)]">
              <p className="text-xs font-bold uppercase">Ready</p>
              <p className="mt-0.5 font-display text-xl font-bold">{ctx.readiness}%</p>
            </div>
            <div className="rounded-xl border-2 border-ink-border bg-accent p-3 text-[#18181B] shadow-[3px_3px_0px_var(--border-ink)]">
              <p className="text-xs font-bold uppercase flex items-center gap-1">
                <Flame className="h-3.5 w-3.5" weight="bold" /> Streak
              </p>
              <p className="mt-0.5 font-display text-xl font-bold">{ctx.streakDays}d</p>
            </div>
            <div className="rounded-xl border-2 border-ink-border bg-pop-mint p-3 text-[#18181B] shadow-[3px_3px_0px_var(--border-ink)]">
              <p className="text-xs font-bold uppercase">Focus</p>
              <p className="mt-0.5 font-display text-xl font-bold">
                {formatMinutes(ctx.totalMinutes)}
              </p>
            </div>
          </div>
        )}

        <div className="brutal-card p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-ink">Weak &amp; Due Topics</span>
            <Link href="/insights" className="text-xs font-bold text-ink underline">
              {ctx?.dueCount ?? 0} due
            </Link>
          </div>
          <div className="space-y-2">
            {(ctx?.weakTopics ?? []).length === 0 ? (
              <p className="text-xs text-muted">No weak topics flagged.</p>
            ) : (
              ctx?.weakTopics.map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg border-2 border-ink-border bg-canvas p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-ink truncate pr-2">{t.topic}</span>
                    <span className="rounded-full border border-ink-border bg-pop-coral px-2 py-0.5 font-mono text-xs font-bold text-[#18181B]">
                      {t.masteryScore}%
                    </span>
                  </div>
                  <div className="flex gap-3 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => setInput(`Break down the core tradeoffs of ${t.topic}`)}
                      className="text-muted hover:text-ink underline"
                    >
                      Ask tutor
                    </button>
                    <Link
                      href={`/insights?quiz=${encodeURIComponent(t.topic)}`}
                      className="text-ink underline"
                    >
                      Quiz now →
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {ctx?.activePlanProgress && (
          <div className="brutal-card p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-ink">Study Plan</span>
              <Link href="/study-plan" className="text-xs font-bold text-ink underline">
                Open
              </Link>
            </div>
            <p className="text-xs font-medium text-body">{ctx.activePlanProgress.title}</p>
            <div className="flex items-center justify-between font-mono text-xs font-bold text-ink">
              <span>
                {ctx.activePlanProgress.completed}/{ctx.activePlanProgress.total} done
              </span>
              <span>
                {ctx.activePlanProgress.total > 0
                  ? Math.round(
                    (ctx.activePlanProgress.completed / ctx.activePlanProgress.total) * 100
                  )
                  : 0}
                %
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full border-2 border-ink-border bg-canvas overflow-hidden">
              <div
                className="h-full bg-pop-mint"
                style={{
                  width: `${ctx.activePlanProgress.total > 0
                    ? Math.round(
                      (ctx.activePlanProgress.completed / ctx.activePlanProgress.total) * 100
                    )
                    : 0
                    }%`,
                }}
              />
            </div>
          </div>
        )}

        <div className="brutal-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
              <Brain className="h-4 w-4" weight="bold" />
              Saved Memories
            </span>
            <span className="font-mono text-xs font-bold text-muted">
              {ctx?.memories.length ?? 0}
            </span>
          </div>

          <form onSubmit={handleAddMemory} className="flex gap-1.5">
            <input
              value={newMemory}
              onChange={(e) => setNewMemory(e.target.value)}
              placeholder="Add goal or preference..."
              className="flex-1 rounded-lg border-2 border-ink-border bg-canvas px-2.5 py-1.5 text-xs text-ink outline-none"
            />
            <button
              type="submit"
              disabled={addingMemory || !newMemory.trim()}
              className="btn-primary inline-flex items-center justify-center px-2.5 disabled:opacity-50"
              aria-label="Add memory"
            >
              <Plus className="h-3.5 w-3.5" weight="bold" />
            </button>
          </form>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {(ctx?.memories ?? []).map((mem) => (
              <div
                key={mem.id}
                className="group flex items-start justify-between gap-2 rounded-lg border-2 border-ink-border bg-canvas p-2.5 text-xs"
              >
                <div className="space-y-1">
                  <span className="inline-block rounded-full border border-ink-border bg-pop-lilac px-2 py-0.5 text-xs font-bold capitalize text-[#18181B]">
                    {mem.category}
                  </span>
                  <p className="text-body leading-relaxed">{mem.content}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteMemory(mem.id)}
                  aria-label="Delete memory"
                  className="opacity-0 group-hover:opacity-100 text-muted hover:text-pastel-red-fg shrink-0"
                >
                  <Trash className="h-3.5 w-3.5" weight="bold" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}
