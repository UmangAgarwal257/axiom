"use client";

import { Check, Copy } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

export function CopyButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable (e.g., non-secure context or denied permission)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={copied ? "Copied to clipboard" : label}
      className="select-none inline-flex items-center gap-1 rounded-md border border-hairline bg-surface px-2 py-0.5 text-[11px] font-bold text-muted transition hover:border-ink-border hover:text-ink"
    >
      {copied ? (
        <>
          <Check className="h-3 w-3 text-pastel-green-fg" weight="bold" />
          <span className="text-pastel-green-fg">Copied</span>
        </>
      ) : (
        <>
          <Copy className="h-3 w-3" weight="bold" />
          <span>{label}</span>
        </>
      )}
    </button>
  );
}
