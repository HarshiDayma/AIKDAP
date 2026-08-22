import { Fragment, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Small dependency-free Markdown renderer covering exactly what the synopsis
 * generator emits: headings, emphasis, lists, tables, blockquotes, fenced code
 * and `[n]` citation markers. Output is React elements — no HTML injection.
 */

interface MarkdownProps {
  content: string;
  className?: string;
  onCitationClick?: (marker: string) => void;
}

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\[\d+\])/g;

function renderInline(text: string, onCitationClick?: (marker: string) => void): ReactNode[] {
  return text.split(INLINE).filter(Boolean).map((token, index) => {
    const key = `${index}-${token.slice(0, 8)}`;

    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={key} className="font-semibold text-fg">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      return (
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={key}
          className="rounded bg-surface-3 px-1.5 py-0.5 font-mono text-[0.85em] text-accent"
        >
          {token.slice(1, -1)}
        </code>
      );
    }

    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
    if (link) {
      return (
        <a
          key={key}
          href={link[2]}
          target="_blank"
          rel="noreferrer noopener"
          className="text-brand underline decoration-brand/40 underline-offset-2 hover:decoration-brand"
        >
          {link[1]}
        </a>
      );
    }

    const citation = /^\[(\d+)\]$/.exec(token);
    if (citation) {
      return (
        <button
          key={key}
          type="button"
          onClick={() => onCitationClick?.(citation[1])}
          title={`Jump to reference ${citation[1]}`}
          className="mx-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded bg-brand-soft px-1 align-super text-[10px] font-semibold text-brand transition-colors hover:brightness-125"
        >
          {citation[1]}
        </button>
      );
    }

    return <Fragment key={key}>{token}</Fragment>;
  });
}

export function Markdown({ content, className, onCitationClick }: MarkdownProps) {
  const lines = content.split('\n');
  const blocks: ReactNode[] = [];
  let index = 0;

  const push = (node: ReactNode) => blocks.push(<Fragment key={blocks.length}>{node}</Fragment>);

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    // Fenced code
    if (line.trimStart().startsWith('```')) {
      const body: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trimStart().startsWith('```')) {
        body.push(lines[index]);
        index += 1;
      }
      index += 1;
      push(
        <pre className="overflow-x-auto rounded-xl border border-line bg-surface-2/70 p-4 text-[12.5px] leading-relaxed">
          <code className="font-mono text-fg-secondary">{body.join('\n')}</code>
        </pre>,
      );
      continue;
    }

    // Table
    if (line.trim().startsWith('|') && lines[index + 1]?.includes('---')) {
      const header = line.split('|').slice(1, -1).map((cell) => cell.trim());
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && lines[index].trim().startsWith('|')) {
        rows.push(lines[index].split('|').slice(1, -1).map((cell) => cell.trim()));
        index += 1;
      }
      push(
        <div className="overflow-x-auto rounded-xl border border-line">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-surface-2/70">
                {header.map((cell) => (
                  <th
                    key={cell}
                    className="border-b border-line px-3.5 py-2.5 text-left text-[12px] font-semibold uppercase tracking-wide text-fg-muted"
                  >
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="border-b border-line last:border-0">
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex} className="px-3.5 py-2.5 align-top text-fg-secondary">
                      {renderInline(cell, onCitationClick)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('>')) {
      const body: string[] = [];
      while (index < lines.length && lines[index].trimStart().startsWith('>')) {
        body.push(lines[index].replace(/^\s*>\s?/, ''));
        index += 1;
      }
      push(
        <blockquote className="rounded-r-lg border-l-2 border-brand bg-brand-soft/40 py-3 pl-4 pr-4 text-[15px] leading-relaxed text-fg-secondary">
          {renderInline(body.join(' '), onCitationClick)}
        </blockquote>,
      );
      continue;
    }

    // Headings
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const text = renderInline(heading[2], onCitationClick);
      push(
        level <= 2 ? (
          <h3 className="mt-2 text-lg font-semibold tracking-tight text-fg">{text}</h3>
        ) : (
          <h4 className="mt-1 text-[15px] font-semibold text-fg">{text}</h4>
        ),
      );
      index += 1;
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*\d+\.\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*\d+\.\s+/, ''));
        index += 1;
      }
      push(
        <ol className="ml-1 space-y-2">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="flex gap-3 text-[15px] leading-relaxed text-fg-secondary">
              <span className="tabular mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-surface-3 text-[11px] font-semibold text-fg">
                {itemIndex + 1}
              </span>
              <span>{renderInline(item, onCitationClick)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    // Unordered list
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*]\s+/, ''));
        index += 1;
      }
      push(
        <ul className="ml-1 space-y-1.5">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="flex gap-3 text-[15px] leading-relaxed text-fg-secondary">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
              <span>{renderInline(item, onCitationClick)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    // Paragraph
    const paragraph: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !/^\s*([-*]|\d+\.)\s+/.test(lines[index]) &&
      !lines[index].trimStart().startsWith('#') &&
      !lines[index].trimStart().startsWith('>') &&
      !lines[index].trimStart().startsWith('```') &&
      !lines[index].trim().startsWith('|')
    ) {
      paragraph.push(lines[index]);
      index += 1;
    }
    push(
      <p className="text-[15px] leading-[1.75] text-fg-secondary">
        {renderInline(paragraph.join(' '), onCitationClick)}
      </p>,
    );
  }

  return <div className={cn('space-y-4', className)}>{blocks}</div>;
}
