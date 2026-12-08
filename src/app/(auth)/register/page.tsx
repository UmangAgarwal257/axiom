"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { AxiomMark } from "@/components/ui/AxiomMark";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { signUp } from "@/lib/auth-client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await signUp.email({ name, email, password });
    if (res.error) {
      setError(res.error.message ?? "Could not create account.");
      setLoading(false);
      return;
    }
    await fetch("/api/user/init", { method: "POST" }).catch(() => {});
    router.push("/workspace");
    router.refresh();
  }

  return (
    <div className="min-h-[100dvh] bg-canvas flex flex-col justify-between px-6 py-8">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="inline-flex items-center gap-2.5">
          <AxiomMark className="h-8 w-8" />
          <span className="font-display text-xl font-bold tracking-tight text-ink">Axiom</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto w-full max-w-md brutal-card-lg p-8 space-y-6">
        <div>
          <span className="inline-block rounded-full border-2 border-ink-border bg-pop-mint px-3 py-0.5 text-xs font-bold text-[#18181B]">
            New Studio
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-ink">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-muted">
            Set up your personal study workbench in seconds.
          </p>
        </div>

        <GoogleButton label="Sign up with Google" />

        <div className="relative flex items-center">
          <div className="flex-grow border-t-2 border-ink-border/20" />
          <span className="mx-3 font-mono text-xs font-medium text-muted">or email</span>
          <div className="flex-grow border-t-2 border-ink-border/20" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Full name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Clara Lindqvist"
              className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:bg-surface"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="clara@university.edu"
              className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:bg-surface"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-ink">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-lg border-2 border-ink-border bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:bg-surface"
            />
          </div>

          {error && (
            <p className="rounded-lg border-2 border-ink-border bg-pastel-red-bg px-3 py-2 text-xs font-medium text-pastel-red-fg">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full px-4 py-2.5 text-sm disabled:opacity-50"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="text-center text-xs text-muted">
          Already registered?{" "}
          <Link href="/signin" className="font-bold text-ink underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </main>

      <footer className="mx-auto w-full max-w-5xl text-center text-xs font-medium text-muted">
        Axiom Study Workbench
      </footer>
    </div>
  );
}
