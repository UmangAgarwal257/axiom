import React from "react";

function formatInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, i) => {
    if (token.startsWith("**") && token.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`")) {
      return (
        <code
          key={i}
          className="rounded border border-hairline bg-subtle px-1.5 py-0.5 font-mono text-[0.84em] text-ink"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{token}</React.Fragment>;
  });
}

export function ProseText({
  content,
  onCitationClick,
}: {
  content: string;
  onCitationClick?: (page: number) => void;
}) {
  const lines = content.split("\n");

  return (
    <div className="space-y-2 text-[14px] leading-[1.65] text-body">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;

        if (trimmed.startsWith("### ")) {
          return (
            <h4 key={idx} className="pt-1.5 text-sm font-semibold tracking-tight text-ink">
              {trimmed.slice(4)}
            </h4>
          );
        }
        if (trimmed.startsWith("## ")) {
          return (
            <h3 key={idx} className="pt-1.5 text-base font-semibold tracking-tight text-ink">
              {trimmed.slice(3)}
            </h3>
          );
        }
        if (trimmed.startsWith("# ")) {
          return (
            <h2 key={idx} className="pt-1.5 text-lg font-semibold tracking-tight text-ink">
              {trimmed.slice(2)}
            </h2>
          );
        }

        const renderWithCitations = (raw: string) => {
          if (!onCitationClick) return formatInline(raw);
          const parts = raw.split(/(\[p\.\s*\d+\])/gi);
          return parts.map((part, pIdx) => {
            const match = part.match(/^\[p\.\s*(\d+)\]$/i);
            if (match) {
              const page = Number(match[1]);
              return (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() => onCitationClick(page)}
                  className="mx-0.5 inline-flex items-center rounded border-2 border-ink-border bg-pop-sky px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#18181B] transition hover:bg-accent active:scale-[0.97]"
                >
                  p. {page}
                </button>
              );
            }
            return <React.Fragment key={pIdx}>{formatInline(part)}</React.Fragment>;
          });
        };

        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={idx} className="flex gap-2.5 pl-1">
              <span className="mt-2.5 h-1 w-1 shrink-0 rounded-full bg-muted" />
              <div className="flex-1">{renderWithCitations(trimmed.slice(2))}</div>
            </div>
          );
        }

        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={idx} className="flex gap-2.5 pl-1">
              <span className="pt-0.5 font-mono text-xs font-medium text-muted">
                {numMatch[1]}.
              </span>
              <div className="flex-1">{renderWithCitations(numMatch[2])}</div>
            </div>
          );
        }

        return <p key={idx}>{renderWithCitations(trimmed)}</p>;
      })}
    </div>
  );
}
