import Link from "next/link";
import { AxiomMark } from "@/components/ui/AxiomMark";

export default function NotFound() {
  return (
    <div className="min-h-[100dvh] bg-canvas flex flex-col items-center justify-center px-6 text-center">
      <div className="brutal-card-lg max-w-md w-full p-8 space-y-5">
        <AxiomMark className="mx-auto h-10 w-10" />
        <div className="space-y-2">
          <span className="inline-block rounded-full border-2 border-ink-border bg-pop-coral px-3 py-0.5 font-mono text-xs font-bold text-[#18181B]">
            404
          </span>
          <h1 className="font-display text-3xl font-bold text-ink">Page not found</h1>
          <p className="text-sm text-muted">
            The study document or workspace route you requested does not exist.
          </p>
        </div>
        <div className="flex justify-center gap-3">
          <Link href="/workspace" className="btn-primary px-4 py-2 text-xs">
            Open Studio
          </Link>
          <Link href="/" className="btn-secondary px-4 py-2 text-xs">
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
