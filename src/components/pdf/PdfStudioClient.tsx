"use client";

import { useChat } from "@ai-sdk/react";
import {
  ArrowCounterClockwise,
  ArrowLeft,
  BookOpen,
  CaretLeft,
  CaretRight,
  PaperPlaneRight,
  WarningCircle,
} from "@phosphor-icons/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CopyButton } from "@/components/ui/CopyButton";
import { ProseText } from "@/components/ui/ProseText";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatPdfPageBlocks } from "@/lib/rag";

interface PageBlock {
  pageNumber: number;
  text: string;
}

function getMessageText(m: UIMessage): string {
  if (!Array.isArray(m.parts)) return "";
  return m.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
}

export function PdfStudioClient({
  document,
  hasBinaryFile,
  pages,
  initialMessages,
}: {
  document: { id: string; title: string; fileName: string; totalPages: number };
  hasBinaryFile: boolean;
  pages: PageBlock[];
  initialMessages: UIMessage[];
}) {
  const [activePage, setActivePage] = useState(1);
  const [viewMode, setViewMode] = useState<"reader" | "native">("reader");
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: `/api/pdf/${document.id}/chat`,
      }),
    [document.id]
  );

  const { messages, sendMessage, status, error, clearError, regenerate } = useChat({
    id: `pdf-${document.id}`,
    messages: initialMessages,
    transport,
  });

  const isStreaming = status === "submitted" || status === "streaming";

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isStreaming]);

  const currentPageBlock =
    pages.find((p) => p.pageNumber === activePage) ?? pages[0] ?? { pageNumber: 1, text: "" };
  const formattedPage = useMemo(
    () => formatPdfPageBlocks(currentPageBlock.text, document.title),
    [currentPageBlock.text, document.title]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    clearError();
    setInput("");
    await sendMessage({ text: trimmed });
  }

  return (
    <div className="space-y-3 min-h-[calc(100dvh-3.5rem)] xl:h-[calc(100dvh-3.5rem)] flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/pdf" className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" weight="bold" />
            Library
          </Link>
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight text-ink">
              {document.title}
            </h1>
            <p className="text-xs font-medium text-muted">
              {document.fileName} ({document.totalPages} pages)
            </p>
          </div>
        </div>

        {hasBinaryFile && (
          <div className="inline-flex rounded-lg border-2 border-ink-border bg-surface p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode("reader")}
              className={`rounded-md px-3 py-1 transition ${viewMode === "reader" ? "bg-accent text-[#18181B]" : "text-muted hover:text-ink"
                }`}
            >
              Indexed Text
            </button>
            <button
              type="button"
              onClick={() => setViewMode("native")}
              className={`rounded-md px-3 py-1 transition ${viewMode === "native" ? "bg-accent text-[#18181B]" : "text-muted hover:text-ink"
                }`}
            >
              Original PDF
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 flex-1 min-h-0">
        {/* Left: Document Viewer */}
        <section className="lg:col-span-5 min-w-0 brutal-card-lg flex flex-col min-h-[320px] overflow-hidden">
          <div className="flex items-center justify-between border-b-2 border-ink-border px-4 py-2.5 bg-subtle">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
              <BookOpen className="h-4 w-4" weight="bold" />
              Page {activePage} of {Math.max(document.totalPages, pages.length)}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activePage <= 1}
                onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                className="btn-secondary inline-flex h-7 w-7 items-center justify-center disabled:opacity-40"
                aria-label="Previous page"
              >
                <CaretLeft className="h-3.5 w-3.5" weight="bold" />
              </button>
              <button
                type="button"
                disabled={activePage >= Math.max(document.totalPages, pages.length)}
                onClick={() =>
                  setActivePage((p) => Math.min(Math.max(document.totalPages, pages.length), p + 1))
                }
                className="btn-secondary inline-flex h-7 w-7 items-center justify-center disabled:opacity-40"
                aria-label="Next page"
              >
                <CaretRight className="h-3.5 w-3.5" weight="bold" />
              </button>
            </div>
          </div>

          {viewMode === "native" && hasBinaryFile ? (
            <iframe
              key={activePage}
              src={`/api/pdf/${document.id}/file#page=${activePage}`}
              title={document.title}
              className="w-full flex-1 bg-canvas"
            />
          ) : (
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="flex flex-wrap gap-1.5">
                {pages.map((p) => (
                  <button
                    key={p.pageNumber}
                    type="button"
                    onClick={() => setActivePage(p.pageNumber)}
                    className={`rounded-md border-2 border-ink-border px-2.5 py-0.5 font-mono text-xs font-bold transition ${p.pageNumber === activePage
                      ? "bg-accent text-[#18181B] shadow-[2px_2px_0px_var(--border-ink)]"
                      : "bg-canvas text-ink hover:bg-subtle"
                      }`}
                  >
                    p. {p.pageNumber}
                  </button>
                ))}
              </div>
              <div className="rounded-xl border-2 border-ink-border bg-canvas p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-block rounded-md border-2 border-ink-border bg-pop-sky px-2.5 py-0.5 font-mono text-xs font-bold text-[#18181B]">
                    Page {currentPageBlock.pageNumber}
                  </span>
                  {formattedPage.runningHeader && (
                    <span className="text-xs font-semibold text-muted">
                      {formattedPage.runningHeader}
                    </span>
                  )}
                </div>
                <div className="select-text max-w-[66ch] space-y-4 text-[15.5px] leading-[1.82] text-body">
                  {formattedPage.entries.length > 0 ? (
                    formattedPage.entries.map((entry, idx) =>
                      entry.term ? (
                        <div key={idx} className="rounded-lg border border-hairline bg-surface/60 px-3.5 py-2.5">
                          <span className="font-display text-sm font-bold text-ink">
                            {entry.term}
                          </span>
                          <p className="mt-1 text-[15px] leading-[1.75] text-body">{entry.text}</p>
                        </div>
                      ) : (
                        <p key={idx}>{entry.text}</p>
                      )
                    )
                  ) : (
                    <p className="text-muted">No text extracted for this page.</p>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right: Cited RAG Chat */}
        <section className="lg:col-span-7 min-w-0 brutal-card-lg flex flex-col min-h-[320px] overflow-hidden">
          <div className="flex items-center justify-between border-b-2 border-ink-border px-4 py-2.5 bg-subtle">
            <span className="text-xs font-bold text-ink">
              Cited RAG Chat · Click any [p. X] badge to jump
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {messages.length === 0 && (
              <div className="rounded-xl border-2 border-dashed border-ink-border bg-canvas p-5 space-y-3">
                <p className="font-display text-lg font-bold text-ink">
                  Interrogate this document
                </p>
                <p className="text-xs text-muted">
                  Every answer references exact page numbers from your indexed file.
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    "Summarize the core argument of this document",
                    "What formulas or tradeoffs are explained here?",
                    "Create 3 exam questions from these pages",
                  ].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setInput(q)}
                      className="btn-secondary px-3 py-1.5 text-xs"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m) => {
              const isUser = m.role === "user";
              const text = getMessageText(m);
              if (!isUser && !text.trim()) return null;

              return (
                <div
                  key={m.id}
                  className={`flex min-w-0 flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <span className="text-xs font-bold text-muted">
                      {isUser ? "You" : "PDF Studio"}
                    </span>
                    {!isUser && <CopyButton text={text} />}
                  </div>
                  <div
                    className={`select-text min-w-0 rounded-xl border-2 border-ink-border px-4 py-3 shadow-[3px_3px_0px_var(--border-ink)] ${isUser
                      ? "max-w-[85%] bg-pop-sky text-[#18181B] selection:bg-accent selection:text-[#18181B]"
                      : "w-full max-w-[97%] bg-canvas text-body"
                      }`}
                  >
                    {isUser ? (
                      <p className="text-[15px] font-semibold leading-relaxed whitespace-pre-wrap">
                        {text}
                      </p>
                    ) : (
                      <ProseText content={text} onCitationClick={(page) => setActivePage(page)} />
                    )}
                  </div>
                </div>
              );
            })}

            {isStreaming && (
              <div className="space-y-2 max-w-[75%]">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-14 w-full" />
              </div>
            )}

            {error && (
              <div className="flex items-center justify-between gap-3 rounded-xl border-2 border-ink-border bg-pastel-red-bg px-4 py-3 text-xs font-semibold text-pastel-red-fg">
                <div className="flex items-center gap-2">
                  <WarningCircle className="h-4 w-4 shrink-0" weight="bold" />
                  <span>{error.message || "PDF chat request failed."}</span>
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

          <form onSubmit={handleSubmit} className="border-t-2 border-ink-border bg-subtle/60 p-3.5 flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about this PDF..."
              className="flex-1 rounded-lg border-2 border-ink-border bg-surface px-3.5 py-2 text-sm text-ink outline-none"
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              className="btn-primary inline-flex h-10 items-center gap-1.5 px-4 text-xs disabled:opacity-50"
            >
              <PaperPlaneRight className="h-3.5 w-3.5" weight="bold" />
              Ask
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
