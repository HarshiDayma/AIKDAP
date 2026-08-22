import { Fragment, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Code2,
  ExternalLink,
  FileSearch,
  Search,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/empty-state';
import { RadialProgress } from '@/components/ui/progress';
import { Tooltip } from '@/components/ui/tooltip';
import { cn, formatNumber, truncate } from '@/lib/utils';
import type { Paper } from '@/types';

type SortKey = 'relevance' | 'citations' | 'year' | 'title';

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'citations', label: 'Citations' },
  { value: 'year', label: 'Year' },
  { value: 'title', label: 'Title' },
];

export function PaperMatrix({ papers }: { papers: Paper[] }) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('relevance');
  const [descending, setDescending] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [codeOnly, setCodeOnly] = useState(false);

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = papers.filter((paper) => {
      if (codeOnly && !paper.codeUrl) return false;
      if (!term) return true;
      return `${paper.title} ${paper.authors.join(' ')} ${paper.venue} ${paper.tags.join(' ')} ${paper.methodologies.join(' ')}`
        .toLowerCase()
        .includes(term);
    });

    return [...filtered].sort((a, b) => {
      const direction = descending ? -1 : 1;
      if (sortKey === 'title') return a.title.localeCompare(b.title) * -direction;
      return (a[sortKey] - b[sortKey]) * direction;
    });
  }, [papers, search, sortKey, descending, codeOnly]);

  if (!papers.length) {
    return (
      <EmptyState
        icon={<FileSearch className="h-5 w-5" />}
        title="No papers retrieved"
        description="The Paper Search Agent has not returned results for this run yet."
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <div className="min-w-56 flex-1">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Filter by title, author, venue or method…"
            aria-label="Filter papers"
            leadingIcon={<Search className="h-4 w-4" />}
          />
        </div>

        <label className="flex items-center gap-2 text-[13px] text-fg-secondary">
          <input
            type="checkbox"
            checked={codeOnly}
            onChange={(event) => setCodeOnly(event.target.checked)}
            className="h-4 w-4 rounded border-line accent-[var(--brand)]"
          />
          Code available
        </label>

        <div className="w-44">
          <Select
            aria-label="Sort papers by"
            options={SORT_OPTIONS}
            value={sortKey}
            onChange={(event) => setSortKey(event.target.value as SortKey)}
          />
        </div>

        <button
          type="button"
          onClick={() => setDescending((current) => !current)}
          className="inline-flex h-9.5 items-center gap-1.5 rounded-lg border border-line bg-surface-2/70 px-3 text-[13px] text-fg-secondary transition-colors hover:text-fg"
          aria-label={descending ? 'Sort ascending' : 'Sort descending'}
        >
          {descending ? <ArrowDown className="h-3.5 w-3.5" /> : <ArrowUp className="h-3.5 w-3.5" />}
          {descending ? 'Desc' : 'Asc'}
        </button>

        <span className="tabular text-xs text-fg-muted">
          {rows.length} of {papers.length}
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-4xl border-collapse text-sm">
          <thead>
            <tr className="border-b border-line bg-surface-2/50 text-left">
              <th className="w-10" />
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Paper
              </th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Year
              </th>
              <th className="px-3 py-2.5 text-right text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Citations
              </th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Key finding
              </th>
              <th className="px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Methodology
              </th>
              <th className="px-3 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Relevance
              </th>
              <th className="px-3 py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                Links
              </th>
            </tr>
          </thead>

          <tbody>
            {rows.map((paper) => {
              const open = expanded === paper.id;
              return (
                <Fragment key={paper.id}>
                  <tr
                    className={cn(
                      'border-b border-line transition-colors hover:bg-surface-2/60',
                      open && 'bg-surface-2/70',
                    )}
                  >
                    <td className="pl-3">
                      <button
                        type="button"
                        onClick={() => setExpanded(open ? null : paper.id)}
                        aria-expanded={open}
                        aria-label={open ? 'Collapse row' : 'Expand row'}
                        className="rounded p-1 text-fg-muted transition-colors hover:text-fg"
                      >
                        <motion.span animate={{ rotate: open ? 90 : 0 }} className="block">
                          <ChevronRight className="h-4 w-4" />
                        </motion.span>
                      </button>
                    </td>

                    <td className="max-w-sm px-3 py-3">
                      <p className="font-medium leading-snug text-fg">{paper.title}</p>
                      <p className="mt-0.5 text-xs text-fg-muted">
                        {paper.authors.slice(0, 3).join(', ')}
                        {paper.authors.length > 3 ? ' et al.' : ''} · {paper.venue}
                      </p>
                    </td>

                    <td className="tabular px-3 py-3 text-fg-secondary">{paper.year}</td>

                    <td className="tabular px-3 py-3 text-right font-medium text-fg">
                      {formatNumber(paper.citations)}
                    </td>

                    <td className="max-w-xs px-3 py-3 text-[13px] leading-relaxed text-fg-secondary">
                      {truncate(paper.keyFindings[0] ?? '—', 92)}
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-1">
                        {paper.methodologies.slice(0, 2).map((method) => (
                          <Badge key={method} variant="outline">
                            {method}
                          </Badge>
                        ))}
                        {paper.methodologies.length > 2 ? (
                          <Badge variant="neutral">+{paper.methodologies.length - 2}</Badge>
                        ) : null}
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex justify-center">
                        <Tooltip content={`${paper.relevance}% match to the objective`}>
                          <RadialProgress
                            value={paper.relevance}
                            size={38}
                            tone={
                              paper.relevance >= 90
                                ? 'success'
                                : paper.relevance >= 80
                                  ? 'brand'
                                  : 'warning'
                            }
                          />
                        </Tooltip>
                      </div>
                    </td>

                    <td className="px-3 py-3">
                      <div className="flex items-center justify-center gap-1.5">
                        {paper.codeUrl ? (
                          <Tooltip content="Reference implementation" side="left">
                            <a
                              href={paper.codeUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="rounded-md p-1.5 text-fg-muted transition-colors hover:bg-surface-3 hover:text-accent"
                              aria-label={`Code for ${paper.title}`}
                            >
                              <Code2 className="h-4 w-4" />
                            </a>
                          </Tooltip>
                        ) : null}
                        {paper.pdfUrl ? (
                          <Tooltip content="Open PDF" side="left">
                            <a
                              href={paper.pdfUrl}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="rounded-md p-1.5 text-fg-muted transition-colors hover:bg-surface-3 hover:text-brand"
                              aria-label={`PDF for ${paper.title}`}
                            >
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          </Tooltip>
                        ) : null}
                      </div>
                    </td>
                  </tr>

                  <AnimatePresence>
                    {open ? (
                      <tr>
                        <td colSpan={8} className="border-b border-line bg-surface-2/40 p-0">
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden"
                          >
                            <div className="grid gap-5 p-5 lg:grid-cols-3">
                              <div className="lg:col-span-2">
                                <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                                  Abstract
                                </h4>
                                <p className="text-[13px] leading-relaxed text-fg-secondary">
                                  {paper.abstract}
                                </p>

                                <h4 className="mb-1.5 mt-4 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                                  Key findings
                                </h4>
                                <ul className="space-y-1.5">
                                  {paper.keyFindings.map((finding) => (
                                    <li
                                      key={finding}
                                      className="flex gap-2.5 text-[13px] leading-relaxed text-fg-secondary"
                                    >
                                      <span
                                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                                        aria-hidden
                                      />
                                      {finding}
                                    </li>
                                  ))}
                                </ul>

                                {paper.limitations.length ? (
                                  <>
                                    <h4 className="mb-1.5 mt-4 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                                      Limitations
                                    </h4>
                                    <div className="flex flex-wrap gap-1.5">
                                      {paper.limitations.map((limitation) => (
                                        <Badge key={limitation} variant="warning">
                                          {limitation}
                                        </Badge>
                                      ))}
                                    </div>
                                  </>
                                ) : null}
                              </div>

                              <div className="space-y-4">
                                <div>
                                  <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                                    Methodologies
                                  </h4>
                                  <div className="flex flex-wrap gap-1.5">
                                    {paper.methodologies.map((method) => (
                                      <Badge key={method} variant="brand">
                                        {method}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>

                                {paper.datasetsUsed.length ? (
                                  <div>
                                    <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                                      Datasets used
                                    </h4>
                                    <div className="flex flex-wrap gap-1.5">
                                      {paper.datasetsUsed.map((dataset) => (
                                        <Badge key={dataset} variant="accent">
                                          {dataset}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                ) : null}

                                <div>
                                  <h4 className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                                    Identifiers
                                  </h4>
                                  <p className="text-xs text-fg-secondary">
                                    DOI: {paper.doi ?? '—'}
                                  </p>
                                  <p className="mt-1 text-xs text-fg-secondary">
                                    Access: {paper.openAccess ? 'Open access' : 'Paywalled'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </td>
                      </tr>
                    ) : null}
                  </AnimatePresence>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {rows.length === 0 ? (
        <p className="px-4 py-10 text-center text-sm text-fg-muted">
          No papers match “{search}”.
        </p>
      ) : null}
    </Card>
  );
}
