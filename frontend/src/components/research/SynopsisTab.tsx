import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { BookMarked, Clock, ExternalLink, FileText, Hash, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Markdown } from './Markdown';
import { cn, formatDateTime, formatNumber } from '@/lib/utils';
import type { ResearchSessionDetail } from '@/types';

export function SynopsisTab({ session }: { session: ResearchSessionDetail }) {
  const synopsis = session.synopsis;
  const [activeSection, setActiveSection] = useState(synopsis?.sections[0]?.id ?? '');
  const containerRef = useRef<HTMLDivElement>(null);

  if (!synopsis) {
    return (
      <EmptyState
        icon={<FileText className="h-5 w-5" />}
        title="No synopsis yet"
        description={
          session.status === 'in_progress'
            ? 'The Synthesis Agent writes the synopsis once every upstream branch has finished.'
            : 'This run did not complete, so no synopsis was generated.'
        }
      />
    );
  }

  const scrollTo = (id: string) => {
    setActiveSection(id);
    containerRef.current
      ?.querySelector(`#section-${id}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const jumpToCitation = (marker: string) => {
    containerRef.current
      ?.querySelector(`#citation-${marker}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_240px]">
      <div ref={containerRef} className="min-w-0 space-y-5">
        {/* Abstract */}
        <Card className="p-5 lg:p-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge variant="brand" icon={<Sparkles className="h-3 w-3" />}>
              Executive summary
            </Badge>
            <Badge variant="outline" icon={<Clock className="h-3 w-3" />}>
              {synopsis.readingMinutes} min read
            </Badge>
            <Badge variant="outline" icon={<Hash className="h-3 w-3" />}>
              {formatNumber(synopsis.wordCount)} words
            </Badge>
            <span className="text-[11px] text-fg-muted">
              {synopsis.model} · {formatDateTime(synopsis.generatedAt)}
            </span>
          </div>

          <h2 className="text-xl font-semibold leading-snug tracking-tight text-fg">
            {synopsis.title}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.75] text-fg-secondary">{synopsis.abstract}</p>
        </Card>

        {/* Sections */}
        {synopsis.sections.map((section, index) => (
          <motion.div
            key={section.id}
            id={`section-${section.id}`}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 0.35, delay: Math.min(index * 0.04, 0.2) }}
          >
            <Card className="p-5 lg:p-6">
              <h3 className="mb-4 flex items-center gap-2.5 text-lg font-semibold tracking-tight text-fg">
                <span className="tabular flex h-6 w-6 items-center justify-center rounded-md bg-brand-soft text-[11px] text-brand">
                  {index + 1}
                </span>
                {section.heading}
              </h3>
              <Markdown content={section.markdown} onCitationClick={jumpToCitation} />
            </Card>
          </motion.div>
        ))}

        {/* References */}
        <Card className="p-5 lg:p-6">
          <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold tracking-tight text-fg">
            <BookMarked className="h-4.5 w-4.5 text-brand" aria-hidden />
            References
            <span className="text-sm font-normal text-fg-muted">
              ({synopsis.citations.length})
            </span>
          </h3>
          <ol className="space-y-2.5">
            {synopsis.citations.map((citation) => (
              <li
                key={citation.id}
                id={`citation-${citation.marker}`}
                className="flex gap-3 rounded-lg px-2 py-2 text-sm transition-colors target:bg-brand-soft"
              >
                <span className="tabular mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-surface-3 text-[11px] font-semibold text-fg-secondary">
                  {citation.marker}
                </span>
                <span className="min-w-0">
                  <span className="block text-fg">{citation.title}</span>
                  <span className="mt-0.5 block text-xs text-fg-muted">
                    {citation.authors} · {citation.year}
                  </span>
                  {citation.url ? (
                    <a
                      href={citation.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="mt-1 inline-flex items-center gap-1 text-xs text-brand hover:underline"
                    >
                      View source
                      <ExternalLink className="h-3 w-3" aria-hidden />
                    </a>
                  ) : null}
                </span>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      {/* Section navigation */}
      <nav className="hidden lg:block" aria-label="Synopsis sections">
        <div className="sticky top-4">
          <p className="mb-3 px-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            On this page
          </p>
          <ul className="space-y-0.5">
            {synopsis.sections.map((section) => (
              <li key={section.id}>
                <button
                  type="button"
                  onClick={() => scrollTo(section.id)}
                  className={cn(
                    'w-full rounded-lg border-l-2 px-3 py-2 text-left text-[13px] transition-colors',
                    activeSection === section.id
                      ? 'border-brand bg-brand-soft text-fg'
                      : 'border-transparent text-fg-secondary hover:bg-surface-2 hover:text-fg',
                  )}
                >
                  {section.heading}
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => jumpToCitation(synopsis.citations[0]?.marker ?? '1')}
                className="w-full rounded-lg border-l-2 border-transparent px-3 py-2 text-left text-[13px] text-fg-secondary transition-colors hover:bg-surface-2 hover:text-fg"
              >
                References
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </div>
  );
}
