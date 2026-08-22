import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Boxes,
  Database,
  Download,
  ExternalLink,
  Layers,
  Scale,
  Star,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { RadialProgress } from '@/components/ui/progress';
import { EmptyState } from '@/components/ui/empty-state';
import { Tabs } from '@/components/ui/tabs';
import { TECH_CATEGORY_LABELS } from '@/lib/constants';
import { compactNumber, formatDate, formatNumber } from '@/lib/utils';
import type { Dataset, Maturity, TechStackRecommendation } from '@/types';

const MATURITY: Record<Maturity, { label: string; variant: BadgeProps['variant'] }> = {
  experimental: { label: 'Experimental', variant: 'warning' },
  emerging: { label: 'Emerging', variant: 'info' },
  stable: { label: 'Stable', variant: 'success' },
  industry_standard: { label: 'Industry standard', variant: 'brand' },
};

export function TechStackTab({
  techStack,
  datasets,
}: {
  techStack: TechStackRecommendation[];
  datasets: Dataset[];
}) {
  const [view, setView] = useState<'stack' | 'datasets'>('stack');

  if (!techStack.length && !datasets.length) {
    return (
      <EmptyState
        icon={<Boxes className="h-5 w-5" />}
        title="No recommendations yet"
        description="The Tech Stack and Dataset agents populate this tab once they finish."
      />
    );
  }

  return (
    <div className="space-y-5">
      <Tabs
        variant="pill"
        ariaLabel="Recommendation type"
        value={view}
        onChange={setView}
        items={[
          { value: 'stack', label: 'Tech stack', icon: <Layers className="h-3.5 w-3.5" />, count: techStack.length },
          { value: 'datasets', label: 'Datasets', icon: <Database className="h-3.5 w-3.5" />, count: datasets.length },
        ]}
        className="w-fit"
      />

      {view === 'stack' ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {techStack.map((tech, index) => (
            <motion.div
              key={tech.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: Math.min(index * 0.04, 0.24) }}
            >
              <Card interactive className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-fg">{tech.name}</h3>
                      <Badge variant={MATURITY[tech.maturity].variant}>
                        {MATURITY[tech.maturity].label}
                      </Badge>
                    </div>
                    <p className="mt-0.5 text-[11px] uppercase tracking-wider text-fg-muted">
                      {TECH_CATEGORY_LABELS[tech.category]}
                    </p>
                  </div>
                  <div className="text-center">
                    <RadialProgress
                      value={tech.compatibility}
                      size={46}
                      tone={tech.compatibility >= 90 ? 'success' : 'brand'}
                    />
                    <p className="mt-1 text-[10px] text-fg-muted">fit</p>
                  </div>
                </div>

                <p className="mt-3 text-[13px] leading-relaxed text-fg-secondary">
                  {tech.description}
                </p>

                <div className="mt-3 rounded-lg border border-line bg-surface-2/50 p-3">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                    Why this fits
                  </p>
                  <p className="text-[12.5px] leading-relaxed text-fg-secondary">{tech.reason}</p>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] text-fg-muted">
                  <span className="inline-flex items-center gap-1">
                    <Star className="h-3 w-3" aria-hidden />
                    <span className="tabular">{compactNumber(tech.stars)}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Scale className="h-3 w-3" aria-hidden />
                    {tech.license}
                  </span>
                  <span>{tech.language}</span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="text-[11px] text-fg-muted">Alternatives:</span>
                  {tech.alternatives.map((alternative) => (
                    <Badge key={alternative} variant="outline">
                      {alternative}
                    </Badge>
                  ))}
                </div>

                <div className="mt-auto pt-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full justify-center"
                    onClick={() => window.open(tech.docsUrl, '_blank', 'noopener')}
                  >
                    <BookOpen className="h-3.5 w-3.5" aria-hidden />
                    Documentation
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {datasets.map((dataset, index) => (
            <motion.div
              key={dataset.id}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: Math.min(index * 0.04, 0.24) }}
            >
              <Card interactive className="flex h-full flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-[15px] font-semibold text-fg">{dataset.name}</h3>
                    <p className="mt-0.5 text-[11px] text-fg-muted">{dataset.provider}</p>
                  </div>
                  <div className="text-center">
                    <RadialProgress
                      value={dataset.compatibility}
                      size={46}
                      tone={dataset.compatibility >= 90 ? 'success' : 'brand'}
                    />
                    <p className="mt-1 text-[10px] text-fg-muted">fit</p>
                  </div>
                </div>

                <p className="mt-3 text-[13px] leading-relaxed text-fg-secondary">
                  {dataset.description}
                </p>

                <dl className="mt-4 grid grid-cols-2 gap-2.5 rounded-lg border border-line bg-surface-2/50 p-3 text-[12px]">
                  <Stat label="Samples" value={formatNumber(dataset.samples)} />
                  <Stat label="Size" value={dataset.sizeLabel} />
                  <Stat label="Modality" value={dataset.modality} />
                  <Stat label="Used in" value={`${dataset.usedInPapers} papers`} />
                </dl>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {dataset.formats.map((format) => (
                    <Badge key={format} variant="outline">
                      {format}
                    </Badge>
                  ))}
                </div>

                <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-fg-muted">
                  <Scale className="h-3 w-3" aria-hidden />
                  {dataset.license} · updated {formatDate(dataset.lastUpdated)}
                </p>

                <div className="mt-auto flex gap-2 pt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    className="flex-1 justify-center"
                    onClick={() => window.open(dataset.url, '_blank', 'noopener')}
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    Details
                  </Button>
                  <Button
                    variant={dataset.downloadUrl ? 'primary' : 'ghost'}
                    size="sm"
                    className="flex-1 justify-center"
                    disabled={!dataset.downloadUrl}
                    title={
                      dataset.downloadUrl
                        ? 'Open the download mirror'
                        : 'Credentialed access — request via the provider'
                    }
                    onClick={() =>
                      dataset.downloadUrl && window.open(dataset.downloadUrl, '_blank', 'noopener')
                    }
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden />
                    {dataset.downloadUrl ? 'Download' : 'Gated'}
                  </Button>
                </div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wider text-fg-muted">{label}</dt>
      <dd className="tabular mt-0.5 font-medium capitalize text-fg">{value}</dd>
    </div>
  );
}
