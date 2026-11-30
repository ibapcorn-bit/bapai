import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  fontSize?: 'sm' | 'md' | 'lg';
}

function CodeBlock({
  language,
  code,
  streaming = false,
}: {
  language: string;
  code: string;
  streaming?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="my-2.5 border border-white/15 bg-[#040507] text-slate-100 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 bg-[#0A0C10] text-[10.5px] text-slate-400">
        <div className="flex items-center gap-2 font-mono">
          <span>{language || 'code'}</span>
          {streaming && (
            <span className="text-[9px] uppercase tracking-wider text-cyan-400">streaming</span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-[10.5px] font-mono text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'COPIED' : 'COPY'}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed font-mono text-slate-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key}
          className="px-1.5 py-0.5 mx-0.5 bg-white/[0.06] text-slate-100 font-mono text-[0.86em] border border-white/10"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key} className="italic text-slate-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        nodes.push(
          <a
            key={key}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sky-400 underline underline-offset-2 hover:text-sky-300"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function splitMarkdownSegments(content: string): Array<{ type: 'text' | 'code'; value: string; streaming?: boolean }> {
  const result: Array<{ type: 'text' | 'code'; value: string; streaming?: boolean }> = [];
  const rawParts = content.split(/(```[\s\S]*?```)/g);

  for (let idx = 0; idx < rawParts.length; idx++) {
    const part = rawParts[idx];
    if (!part) continue;

    if (part.startsWith('```') && part.endsWith('```') && part.length >= 6) {
      result.push({ type: 'code', value: part, streaming: false });
      continue;
    }

    // Handle trailing unclosed ``` fence during active SSE streaming
    const openIdx = part.indexOf('```');
    if (idx === rawParts.length - 1 && openIdx !== -1) {
      const before = part.slice(0, openIdx);
      const fence = part.slice(openIdx);
      if (before) result.push({ type: 'text', value: before });
      result.push({ type: 'code', value: fence, streaming: true });
    } else {
      result.push({ type: 'text', value: part });
    }
  }

  return result;
}

export function MarkdownRenderer({ content, fontSize = 'md' }: MarkdownRendererProps) {
  if (!content) return null;

  const sizeClass =
    fontSize === 'sm'
      ? 'text-[12.5px] leading-[1.6]'
      : fontSize === 'lg'
        ? 'text-[15px] leading-[1.7]'
        : 'text-[13.5px] leading-[1.65]';

  const segments = splitMarkdownSegments(content);

  return (
    <div className={`space-y-2.5 ${sizeClass} text-slate-300 break-words`}>
      {segments.map((seg, segIdx) => {
        if (seg.type === 'code') {
          const raw = seg.value;
          const firstNewline = raw.indexOf('\n');
          const language = firstNewline !== -1 ? raw.slice(3, firstNewline).trim() : '';
          const bodyEnd = seg.streaming ? raw.length : raw.length - 3;
          const code =
            firstNewline !== -1
              ? raw.slice(firstNewline + 1, bodyEnd).replace(/\n$/, '')
              : raw.slice(3, bodyEnd);
          return (
            <CodeBlock
              key={`code-${segIdx}`}
              language={language}
              code={code}
              streaming={seg.streaming}
            />
          );
        }

        const lines = seg.value.split('\n');
        const blocks: React.ReactNode[] = [];
        let i = 0;

        while (i < lines.length) {
          const line = lines[i];
          const trimmed = line.trim();

          if (!trimmed) {
            i++;
            continue;
          }

          if (trimmed.startsWith('### ')) {
            blocks.push(
              <h4 key={`h4-${segIdx}-${i}`} className="font-mono text-sm font-semibold text-white pt-2">
                {renderInline(trimmed.slice(4), `h4-${segIdx}-${i}`)}
              </h4>
            );
            i++;
            continue;
          }

          if (trimmed.startsWith('## ')) {
            blocks.push(
              <h3 key={`h3-${segIdx}-${i}`} className="font-display text-base font-semibold text-white pt-2">
                {renderInline(trimmed.slice(3), `h3-${segIdx}-${i}`)}
              </h3>
            );
            i++;
            continue;
          }

          if (trimmed.startsWith('# ')) {
            blocks.push(
              <h2 key={`h2-${segIdx}-${i}`} className="font-display text-lg font-semibold text-white pt-2">
                {renderInline(trimmed.slice(2), `h2-${segIdx}-${i}`)}
              </h2>
            );
            i++;
            continue;
          }

          if (/^[-*_]{3,}$/.test(trimmed)) {
            blocks.push(<hr key={`hr-${segIdx}-${i}`} className="border-white/10 my-3" />);
            i++;
            continue;
          }

          if (
            trimmed.startsWith('|') &&
            i + 1 < lines.length &&
            lines[i + 1].trim().startsWith('|') &&
            lines[i + 1].includes('-')
          ) {
            const parseRow = (row: string) =>
              row
                .trim()
                .replace(/^\|/, '')
                .replace(/\|$/, '')
                .split('|')
                .map((cell) => cell.trim());

            const headers = parseRow(trimmed);
            i += 2;
            const rows: string[][] = [];
            while (i < lines.length && lines[i].trim().startsWith('|')) {
              rows.push(parseRow(lines[i]));
              i++;
            }

            blocks.push(
              <div
                key={`tbl-${segIdx}-${i}`}
                className="my-3 overflow-x-auto border border-white/10 bg-[#080A0E]"
              >
                <table className="w-full text-left text-xs border-collapse font-mono">
                  <thead className="bg-white/[0.04] border-b border-white/10">
                    <tr>
                      {headers.map((h, hIdx) => (
                        <th key={hIdx} className="px-3 py-2 font-semibold text-white whitespace-nowrap">
                          {renderInline(h, `th-${segIdx}-${i}-${hIdx}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {rows.map((r, rIdx) => (
                      <tr key={rIdx} className="hover:bg-white/[0.02]">
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="px-3 py-2 text-slate-300 align-top">
                            {renderInline(cell, `td-${segIdx}-${i}-${rIdx}-${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            continue;
          }

          if (/^[-*]\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
              i++;
            }
            blocks.push(
              <ul key={`ul-${segIdx}-${i}`} className="list-disc pl-5 space-y-1">
                {items.map((item, idx) => (
                  <li key={idx}>{renderInline(item, `uli-${segIdx}-${i}-${idx}`)}</li>
                ))}
              </ul>
            );
            continue;
          }

          if (/^\d+\.\s+/.test(trimmed)) {
            const items: string[] = [];
            while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
              items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
              i++;
            }
            blocks.push(
              <ol key={`ol-${segIdx}-${i}`} className="list-decimal pl-5 space-y-1">
                {items.map((item, idx) => (
                  <li key={idx}>{renderInline(item, `oli-${segIdx}-${i}-${idx}`)}</li>
                ))}
              </ol>
            );
            continue;
          }

          if (trimmed.startsWith('> ')) {
            const quoteLines: string[] = [];
            while (i < lines.length && lines[i].trim().startsWith('> ')) {
              quoteLines.push(lines[i].trim().slice(2));
              i++;
            }
            blocks.push(
              <blockquote
                key={`bq-${segIdx}-${i}`}
                className="border-l-2 border-cyan-400/60 border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-slate-300"
              >
                {renderInline(quoteLines.join(' '), `bq-${segIdx}-${i}`)}
              </blockquote>
            );
            continue;
          }

          const paraLines: string[] = [];
          while (
            i < lines.length &&
            lines[i].trim() !== '' &&
            !lines[i].trim().startsWith('#') &&
            !lines[i].trim().startsWith('>') &&
            !/^[-*]\s+/.test(lines[i].trim()) &&
            !/^\d+\.\s+/.test(lines[i].trim()) &&
            !lines[i].trim().startsWith('|')
          ) {
            paraLines.push(lines[i].trim());
            i++;
          }
          blocks.push(
            <p key={`p-${segIdx}-${i}`}>{renderInline(paraLines.join(' '), `p-${segIdx}-${i}`)}</p>
          );
        }

        return <React.Fragment key={`seg-${segIdx}`}>{blocks}</React.Fragment>;
      })}
    </div>
  );
}
