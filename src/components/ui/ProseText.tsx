import React from "react";

function cleanProseLine(line: string): string {
  return line
    .replace(/【p\.\s*(\d+)】/gi, "[p. $1]")
    .replace(/(\[p\.\s*\d+\])\s+([.,;:!?])/g, "$1$2")
    .replace(/(\[p\.\s*\d+\])([A-Za-z])/g, "$1 $2");
}

function formatInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*(?:[^*]|\*(?!\*))+?\*\*|\*[^*\n]+?\*|`[^`]+?`)/g);
  return tokens.map((token, i) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={i} className="font-semibold text-ink">
          {formatInline(token.slice(2, -2))}
        </strong>
      );
    }
    if (token.startsWith("*") && token.endsWith("*") && token.length > 2) {
      return (
        <em key={i} className="italic text-ink/90">
          {token.slice(1, -1)}
        </em>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={i}
          className="[overflow-wrap:anywhere] rounded border border-ink-border/25 bg-subtle px-1.5 py-0.5 font-mono text-[0.88em] font-medium text-ink"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={i}>{token}</React.Fragment>;
  });
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

function parseTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

export function ProseText({
  content,
  onCitationClick,
}: {
  content: string;
  onCitationClick?: (page: number) => void;
}) {
  const lines = content.split("\n").map(cleanProseLine);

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
            className="mx-0.5 inline-flex items-center rounded border-2 border-ink-border bg-pop-sky px-1.5 py-0.5 font-mono text-xs font-bold text-[#18181B] transition hover:bg-accent active:scale-[0.97]"
          >
            p. {page}
          </button>
        );
      }
      return <React.Fragment key={pIdx}>{formatInline(part)}</React.Fragment>;
    });
  };

  const nodes: React.ReactNode[] = [];
  let idx = 0;

  while (idx < lines.length) {
    const trimmed = lines[idx].trim();

    if (!trimmed) {
      nodes.push(<div key={idx} className="h-1" />);
      idx++;
      continue;
    }

    // Group Markdown tables: header row + separator row + consecutive pipe rows
    if (
      trimmed.startsWith("|") &&
      idx + 1 < lines.length &&
      isTableSeparator(lines[idx + 1])
    ) {
      const headers = parseTableRow(trimmed);
      const rows: string[][] = [];
      let rowIdx = idx + 2;
      while (rowIdx < lines.length && lines[rowIdx].trim().startsWith("|")) {
        rows.push(parseTableRow(lines[rowIdx]));
        rowIdx++;
      }

      nodes.push(
        <div
          key={`table-${idx}`}
          className="my-2 w-full min-w-0 overflow-x-auto rounded-lg border-2 border-ink-border bg-surface"
        >
          <table className="w-full table-auto border-collapse text-left text-sm leading-[1.65]">
            <thead>
              <tr className="border-b-2 border-ink-border bg-subtle">
                {headers.map((header, hIdx) => (
                  <th
                    key={hIdx}
                    className={`px-3.5 py-2.5 font-display text-xs font-bold uppercase tracking-wide text-ink align-top ${
                      hIdx === 0 ? "min-w-[130px]" : "min-w-[180px]"
                    }`}
                  >
                    {renderWithCitations(header)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((cells, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-hairline last:border-b-0 align-top"
                >
                  {headers.map((_, cIdx) => (
                    <td key={cIdx} className="px-3.5 py-2.5 text-body leading-relaxed align-top">
                      {renderWithCitations(cells[cIdx] ?? "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

      idx = rowIdx;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      nodes.push(
        <h4 key={idx} className="pt-2 font-display text-base font-bold tracking-tight text-ink">
          {renderWithCitations(trimmed.slice(4))}
        </h4>
      );
    } else if (trimmed.startsWith("## ")) {
      nodes.push(
        <h3 key={idx} className="pt-2.5 font-display text-lg font-bold tracking-tight text-ink">
          {renderWithCitations(trimmed.slice(3))}
        </h3>
      );
    } else if (trimmed.startsWith("# ")) {
      nodes.push(
        <h2 key={idx} className="pt-3 font-display text-xl font-bold tracking-tight text-ink">
          {renderWithCitations(trimmed.slice(2))}
        </h2>
      );
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      nodes.push(
        <div key={idx} className="flex gap-2.5 pl-1">
          <span className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-ink/60" />
          <div className="min-w-0 flex-1">{renderWithCitations(trimmed.slice(2))}</div>
        </div>
      );
    } else {
      const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
      if (numMatch) {
        nodes.push(
          <div key={idx} className="flex gap-2.5 pl-1">
            <span className="pt-0.5 font-mono text-xs font-semibold text-muted">
              {numMatch[1]}.
            </span>
            <div className="min-w-0 flex-1">{renderWithCitations(numMatch[2])}</div>
          </div>
        );
      } else {
        nodes.push(<p key={idx}>{renderWithCitations(trimmed)}</p>);
      }
    }

    idx++;
  }

  return (
    <div className="select-text w-full min-w-0 space-y-3.5 text-[15.5px] leading-[1.78] text-body">
      {nodes}
    </div>
  );
}
