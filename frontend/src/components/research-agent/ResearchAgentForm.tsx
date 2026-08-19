import { useState } from 'react';
import { z } from 'zod';
import { AlertCircle, Rocket } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { DEPTH_OPTIONS, DOMAIN_OPTIONS, MODEL_OPTIONS, PAPER_SOURCES, PROVIDER_LABELS } from '@/lib/constants';
import type { CreateResearchInput, ModelProvider, ResearchDepth, ResearchDomain } from '@/types';

const CURRENT_YEAR = new Date().getFullYear();

const schema = z.object({
  title: z.string().trim().min(6, 'Give the run a title of at least 6 characters.'),
  objective: z
    .string()
    .trim()
    .min(30, 'Describe the objective in at least 30 characters — the orchestrator plans from it.'),
  yearFrom: z.number().min(1950).max(CURRENT_YEAR),
  yearTo: z.number().min(1950).max(CURRENT_YEAR + 1),
});

function defaultInput(): CreateResearchInput {
  return {
    title: '',
    objective: '',
    domain: 'machine_learning',
    depth: 'standard',
    tags: [],
    filters: {
      yearFrom: CURRENT_YEAR - 6,
      yearTo: CURRENT_YEAR,
      paperLimit: 25,
      minCitations: 0,
      includePreprints: true,
      includeDatasets: true,
      includeCodeOnly: false,
      sources: ['arXiv', 'Semantic Scholar', 'OpenAlex'],
    },
    model: { provider: 'gemini', model: 'gemini-1.5-pro', temperature: 0.3, maxTokens: 8192 },
  };
}

interface ResearchAgentFormProps {
  onSubmit: (input: CreateResearchInput) => void;
  submitting?: boolean;
  submitError?: string | null;
}

/**
 * Compact, single-panel research task submission form — the Research Agent
 * workspace's operator console. Fields mirror the backend's real
 * `CreateResearchInput` schema exactly (`app/schemas/research.py`); nothing
 * here is invented (there is, for example, no "preferred dataset size"
 * field on the backend — only the `includeDatasets` toggle used below).
 */
export function ResearchAgentForm({ onSubmit, submitting, submitError }: ResearchAgentFormProps) {
  const [form, setForm] = useState<CreateResearchInput>(defaultInput);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const patchFilters = (patch: Partial<CreateResearchInput['filters']>) =>
    setForm((current) => ({ ...current, filters: { ...current.filters, ...patch } }));

  const modelsForProvider = MODEL_OPTIONS.filter((option) => option.provider === form.model.provider);

  const selectProvider = (provider: ModelProvider) => {
    const models = MODEL_OPTIONS.filter((option) => option.provider === provider);
    const preferred = models.find((option) => option.recommended) ?? models[0];
    setForm((current) => ({
      ...current,
      model: { ...current.model, provider, model: preferred?.id ?? current.model.model },
    }));
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = schema.safeParse({
      title: form.title,
      objective: form.objective,
      yearFrom: form.filters.yearFrom,
      yearTo: form.filters.yearTo,
    });
    if (!result.success) {
      setErrors(Object.fromEntries(result.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    if (form.filters.yearFrom > form.filters.yearTo) {
      setErrors({ yearFrom: 'The start year must be before the end year.' });
      return;
    }
    setErrors({});
    onSubmit({ ...form, title: form.title.trim(), objective: form.objective.trim() });
  };

  return (
    <Card className="p-5 lg:p-6">
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <Label htmlFor="ra-title">Project title</Label>
          <Input
            id="ra-title"
            value={form.title}
            invalid={Boolean(errors.title)}
            placeholder="e.g. Retrieval-Augmented Generation for Scientific Literature"
            onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
          />
          {errors.title ? <FieldHint tone="error">{errors.title}</FieldHint> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="ra-domain">Domain</Label>
            <Select
              id="ra-domain"
              options={DOMAIN_OPTIONS}
              value={form.domain}
              onChange={(event) =>
                setForm((current) => ({ ...current, domain: event.target.value as ResearchDomain }))
              }
            />
          </div>
          <div>
            <Label htmlFor="ra-depth">Research depth</Label>
            <Select
              id="ra-depth"
              options={DEPTH_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
              value={form.depth}
              onChange={(event) =>
                setForm((current) => ({ ...current, depth: event.target.value as ResearchDepth }))
              }
            />
          </div>
        </div>

        <div>
          <Label htmlFor="ra-objective">Description / objective</Label>
          <Textarea
            id="ra-objective"
            rows={4}
            value={form.objective}
            invalid={Boolean(errors.objective)}
            placeholder="What should the agent pipeline investigate? Include the decision this research feeds into."
            onChange={(event) => setForm((current) => ({ ...current, objective: event.target.value }))}
          />
          {errors.objective ? (
            <FieldHint tone="error">{errors.objective}</FieldHint>
          ) : (
            <FieldHint>{form.objective.trim().length} characters — 30 minimum.</FieldHint>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <Label htmlFor="ra-year-from">Publication year — from</Label>
            <Input
              id="ra-year-from"
              type="number"
              min={1950}
              max={CURRENT_YEAR}
              value={form.filters.yearFrom}
              invalid={Boolean(errors.yearFrom)}
              onChange={(event) => patchFilters({ yearFrom: Number(event.target.value) || CURRENT_YEAR - 5 })}
            />
          </div>
          <div>
            <Label htmlFor="ra-year-to">Publication year — to</Label>
            <Input
              id="ra-year-to"
              type="number"
              min={1950}
              max={CURRENT_YEAR + 1}
              value={form.filters.yearTo}
              onChange={(event) => patchFilters({ yearTo: Number(event.target.value) || CURRENT_YEAR })}
            />
          </div>
          <div>
            <Label htmlFor="ra-paper-limit">
              Preferred papers
              <span className="tabular ml-1.5 font-semibold text-fg">{form.filters.paperLimit}</span>
            </Label>
            <input
              id="ra-paper-limit"
              type="range"
              min={5}
              max={100}
              step={5}
              value={form.filters.paperLimit}
              onChange={(event) => patchFilters({ paperLimit: Number(event.target.value) })}
              className="mt-2.5 w-full accent-[var(--brand)]"
            />
          </div>
        </div>
        {errors.yearFrom ? <FieldHint tone="error">{errors.yearFrom}</FieldHint> : null}

        <div>
          <Label>Sources</Label>
          <div className="flex flex-wrap gap-2">
            {PAPER_SOURCES.map((source) => {
              const active = form.filters.sources.includes(source);
              return (
                <button
                  key={source}
                  type="button"
                  onClick={() =>
                    patchFilters({
                      sources: active
                        ? form.filters.sources.filter((item) => item !== source)
                        : [...form.filters.sources, source],
                    })
                  }
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-[var(--brand)] bg-brand-soft text-brand'
                      : 'border-line bg-surface-2/50 text-fg-secondary hover:border-line-strong hover:text-fg',
                  )}
                >
                  {source}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3.5 rounded-xl border border-line bg-surface-2/40 p-4 sm:grid-cols-2">
          <Switch
            checked={form.filters.includeDatasets}
            onChange={(checked) => patchFilters({ includeDatasets: checked })}
            label="Run the Dataset Agent"
            description="Search HuggingFace, Kaggle, PapersWithCode and UCI."
          />
          <Switch
            checked={form.filters.includePreprints}
            onChange={(checked) => patchFilters({ includePreprints: checked })}
            label="Include preprints"
            description="arXiv and other not-yet-peer-reviewed sources."
          />
          <Switch
            checked={form.filters.includeCodeOnly}
            onChange={(checked) => patchFilters({ includeCodeOnly: checked })}
            label="Code available only"
            description="Keep papers with a public implementation."
            className="sm:col-span-2"
          />
        </div>

        <div>
          <Label>LLM provider</Label>
          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(PROVIDER_LABELS) as ModelProvider[]).map((provider) => {
              const active = provider === form.model.provider;
              return (
                <button
                  key={provider}
                  type="button"
                  onClick={() => selectProvider(provider)}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-left text-[13px] font-medium transition-colors',
                    active
                      ? 'border-[var(--brand)] bg-brand-soft text-brand'
                      : 'border-line bg-surface-2/40 text-fg-secondary hover:border-line-strong',
                  )}
                >
                  {PROVIDER_LABELS[provider]}
                </button>
              );
            })}
          </div>
          <Select
            aria-label="Model"
            className="mt-2.5"
            value={form.model.model}
            options={modelsForProvider.map((option) => ({ value: option.id, label: option.label }))}
            onChange={(event) =>
              setForm((current) => ({ ...current, model: { ...current.model, model: event.target.value } }))
            }
          />
        </div>

        {submitError ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-[color-mix(in_oklab,var(--critical)_40%,transparent)] bg-[color-mix(in_oklab,var(--critical)_10%,transparent)] p-3 text-[13px] text-critical"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {submitError}
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-3 pt-1">
          <Badge variant="outline">
            {DEPTH_OPTIONS.find((option) => option.value === form.depth)?.credits} credits
          </Badge>
          <Button type="submit" variant="primary" size="lg" loading={submitting}>
            <Rocket className="h-4 w-4" aria-hidden />
            Start research agent run
          </Button>
        </div>
      </form>
    </Card>
  );
}
