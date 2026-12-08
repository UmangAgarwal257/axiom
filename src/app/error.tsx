"use client";

import { ArrowCounterClockwise } from "@phosphor-icons/react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-[100dvh] bg-canvas flex flex-col items-center justify-center px-6 text-center">
      <div className="brutal-card-lg max-w-md w-full p-8 space-y-5">
        <span className="inline-block rounded-full border-2 border-ink-border bg-pastel-red-bg px-3 py-0.5 font-mono text-xs font-bold text-pastel-red-fg">
          Error
        </span>
        <h1 className="font-display text-2xl font-bold text-ink">Something went wrong</h1>
        <p className="text-xs text-muted">{error.message || "An unexpected error occurred."}</p>
        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs"
          >
            <ArrowCounterClockwise className="h-3.5 w-3.5" weight="bold" />
            Try again
          </button>
          <Link href="/workspace" className="btn-secondary px-4 py-2 text-xs">
            Workspace
          </Link>
        </div>
      </div>
    </div>
  );
}
