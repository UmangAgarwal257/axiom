"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";

export function GoogleButton({ label = "Continue with Google" }: { label?: string }) {
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/providers")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.googleConfigured === "boolean") {
          setConfigured(d.googleConfigured);
        }
      })
      .catch(() => {});
  }, []);

  async function handleGoogle() {
    setError(null);
    if (configured === false) {
      setError(
        "Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env.local (with callback URL /api/auth/callback/google) and restart pnpm dev."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/workspace",
      });
      if (res?.error) {
        setError(res.error.message ?? "Google sign-in failed.");
        setLoading(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start Google sign-in.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={handleGoogle}
        disabled={loading}
        className="btn-secondary flex w-full items-center justify-center gap-2.5 px-4 py-2.5 text-sm disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>{loading ? "Redirecting to Google..." : label}</span>
      </button>

      {error && (
        <p className="rounded-lg border-2 border-ink-border bg-pastel-amber-bg px-3 py-2 text-xs font-medium text-pastel-amber-fg">
          {error}
        </p>
      )}
    </div>
  );
}
