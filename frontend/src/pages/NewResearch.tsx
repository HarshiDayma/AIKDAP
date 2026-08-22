import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { z } from 'zod';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BookOpen,
  Check,
  Database,
  Gauge,
  Rocket,
  Sparkles,
  X,
} from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Progress } from '@/components/ui/progress';
import { WizardStepper, type WizardStep } from '@/components/research/WizardStepper';
import { AgentGraph } from '@/components/research/AgentGraph';
import { AgentConsole } from '@/components/research/AgentConsole';
import { useAgentStream } from '@/hooks/useAgentStream';
import { useCreateSession } from '@/hooks/useResearch';
import { useToast } from '@/context/toast';
import researchApi from '@/services/research';
import {
  DEPTH_OPTIONS,
  DOMAIN_OPTIONS,
  MODEL_OPTIONS,
  PAPER_SOURCES,
  PROVIDER_LABELS,
} from '@/lib/constants';
import { cn, compactNumber } from '@/lib/utils';
import type { CreateResearchInput, ModelProvider, ResearchDepth, ResearchDomain } from '@/types';

const STEPS: WizardStep[] = [
  { id: 'topic', label: 'Topic & scope', description: 'What are we researching?' },
  { id: 'parameters', label: 'Parameters', description: 'Depth, filters and sources' },
  { id: 'model', label: 'Model', description: 'Provider and generation settings' },
];

const CURRENT_YEAR = new Date().getFullYear();

const topicSchema = z.object({
  title: z.string().trim().min(6, 'Give the run a title of at least 6 characters.'),
  domain: z.string().min(1, 'Pick a research domain.'),
  objective: z
    .string()
    .trim()
    .min(30, 'Describe the objective in at least 30 characters — the orchestrator plans from it.'),
});

const parametersSchema = z.object({
  yearFrom: z.number().min(1950).max(CURRENT_YEAR),
  yearTo: z.number().min(1950).max(CURRENT_YEAR + 1),
  paperLimit: z.number().min(5).max(200),
  sources: z.array(z.string()).min(1, 'Select at least one source.'),
});

function defaultInput(objective = ''): CreateResearchInput {
  return {
    title: '',
    objective,
    domain: 'machine_learning',
    depth: 'standard',
    tags: [],
    filters: {
      yearFrom: CURRENT_YEAR - 6,
      yearTo: CURRENT_YEAR,
      paperLimit: 40,
      minCitations: 10,
      includePreprints: true,
      includeDatasets: true,
      includeCodeOnly: false,
      sources: ['arXiv', 'Semantic Scholar', 'OpenAlex'],
    },
    model: { provider: 'anthropic', model: 'claude-opus-4', temperature: 0.3, maxTokens: 8192 },
  };
}

export default function NewResearch() {
  const location = useLocation() as { state?: { objective?: string } };
  const navigate = useNavigate();
  const { toast } = useToast();
  const createSession = useCreateSession();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<CreateResearchInput>(() =>
    defaultInput(location.state?.objective ?? ''),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [tagDraft, setTagDraft] = useState('');
  const [launchedId, setLaunchedId] = useState<string | null>(null);

  const stream = useAgentStream(launchedId ?? undefined, Boolean(launchedId));

  const depth = DEPTH_OPTIONS.find((option) => option.value === form.depth)!;
  const modelsForProvider = useMemo(
    () => MODEL_OPTIONS.filter((option) => option.provider === form.model.provider),
    [form.model.provider],
  );

  /** Switching provider also picks that provider's recommended model. */
  const selectProvider = (provider: ModelProvider) => {
    const models = MODEL_OPTIONS.filter((option) => option.provider === provider);
    const preferred = models.find((option) => option.recommended) ?? models[0];
    setForm((current) => ({
      ...current,
      model: { ...current.model, provider, model: preferred?.id ?? current.model.model },
    }));
  };

  const patchFilters = (patch: Partial<CreateResearchInput['filters']>) =>
    setForm((current) => ({ ...current, filters: { ...current.filters, ...patch } }));

  const validateStep = (index: number) => {
    if (index === 0) {
      const result = topicSchema.safeParse({
        title: form.title,
        domain: form.domain,
        objective: form.objective,
      });
      if (!result.success) {
        setErrors(
          Object.fromEntries(
            result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
          ),
        );
        return false;
      }
    }
    if (index === 1) {
      const result = parametersSchema.safeParse({
        yearFrom: form.filters.yearFrom,
        yearTo: form.filters.yearTo,
        paperLimit: form.filters.paperLimit,
        sources: form.filters.sources,
      });
      if (!result.success) {
        setErrors(
          Object.fromEntries(
            result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
          ),
        );
        return false;
      }
      if (form.filters.yearFrom > form.filters.yearTo) {
        setErrors({ yearFrom: 'The start year must be before the end year.' });
        return false;
      }
    }
    setErrors({});
    return true;
  };

  const next = () => {
    if (!validateStep(step)) return;
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  const launch = async () => {
    if (!validateStep(0) || !validateStep(1)) {
      setStep(0);
      return;
    }
    try {
      const session = await createSession.mutateAsync({
        ...form,
        title: form.title.trim(),
        objective: form.objective.trim(),
      });
      setLaunchedId(session.id);
      toast({
        title: 'Research run started',
        description: `${session.title} — ${depth.label} · ${form.filters.paperLimit} paper cap`,
        variant: 'success',
      });
    } catch {
      toast({
        title: 'Could not start the run',
        description: 'The orchestrator rejected the request. Check your API keys in Settings.',
        variant: 'error',
      });
    }
  };

  const addTag = () => {
    const tag = tagDraft.trim().toLowerCase().replace(/\s+/g, '-');
    if (!tag || form.tags.includes(tag)) return;
    setForm((current) => ({ ...current, tags: [...current.tags, tag] }));
    setTagDraft('');
  };

  /* ---------------------------------------------------------------------- */
  /* Live execution view                                                    */
  /* ---------------------------------------------------------------------- */

  if (launchedId) {
    const done = stream.status === 'completed';
    const failed = stream.status === 'failed';

    return (
      <PageContainer>
        <PageHeader
          eyebrow={
            <Badge variant={done ? 'success' : failed ? 'danger' : 'info'} dot={!done && !failed}>
              {done ? 'Run complete' : failed ? 'Run cancelled' : 'Agents executing'}
            </Badge>
          }
          title={form.title}
          description={form.objective}
          actions={
            done ? (
              <>
                <Button variant="secondary" onClick={() => navigate('/library')}>
                  Back to library
                </Button>
                <Button variant="primary" onClick={() => navigate(`/research/${launchedId}`)}>
                  Open workspace
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Button>
              </>
            ) : (
              <Button
                variant="secondary"
                onClick={async () => {
                  await researchApi.cancelRun(launchedId);
                  toast({ title: 'Run cancelled', variant: 'warning' });
                }}
              >
                <Ban className="h-4 w-4" aria-hidden />
                Cancel run
              </Button>
            )
          }
        />

        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-brand" aria-hidden />
                <h2 className="text-[15px] font-semibold text-fg">Multi-agent execution</h2>
              </div>
              <div className="flex items-center gap-3">
                <span className="tabular text-sm font-medium text-fg">
                  {stream.overallProgress}%
                </span>
                <span className="text-xs text-fg-muted">
                  {stream.agents.filter((agent) => agent.state === 'completed').length} of{' '}
                  {stream.agents.length} agents finished
                </span>
              </div>
            </div>

            <Progress value={stream.overallProgress} size="md" tone={done ? 'success' : 'brand'} />

            <AgentGraph agents={stream.agents} className="mt-6" />
          </Card>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <AgentConsole logs={stream.logs} height={260} />

            <Card className="p-5">
              <h3 className="mb-4 text-[13px] font-semibold uppercase tracking-wider text-fg-secondary">
                Run configuration
              </h3>
              <dl className="space-y-2.5 text-sm">
                <Row label="Depth" value={depth.label} />
                <Row
                  label="Model"
                  value={`${PROVIDER_LABELS[form.model.provider]} · ${
                    MODEL_OPTIONS.find((option) => option.id === form.model.model)?.label ??
                    form.model.model
                  }`}
                />
                <Row
                  label="Years"
                  value={`${form.filters.yearFrom} – ${form.filters.yearTo}`}
                />
                <Row label="Paper cap" value={String(form.filters.paperLimit)} />
                <Row label="Sources" value={form.filters.sources.join(', ')} />
                <Row
                  label="Tokens used"
                  value={compactNumber(
                    stream.agents.reduce((sum, agent) => sum + agent.tokensUsed, 0),
                  )}
                />
              </dl>

              {done ? (
                <div className="mt-5 rounded-xl border border-[color-mix(in_oklab,var(--good)_40%,transparent)] bg-[color-mix(in_oklab,var(--good)_10%,transparent)] p-3.5">
                  <p className="flex items-center gap-2 text-[13px] font-medium text-good">
                    <Check className="h-4 w-4" aria-hidden />
                    Synopsis generated
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-fg-secondary">
                    The workspace now has the executive summary, paper matrix, stack
                    recommendations and roadmap.
                  </p>
                </div>
              ) : null}
            </Card>
          </div>
        </div>
      </PageContainer>
    );
  }

  /* ---------------------------------------------------------------------- */
  /* Wizard                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <PageContainer className="max-w-[1100px]">
      <PageHeader
        title="New research run"
        description="Three steps: describe the objective, set the retrieval parameters, pick the model. The orchestrator does the rest."
      />

      <WizardStepper steps={STEPS} current={step} onSelect={setStep} className="mb-6" />

      <Card>
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          >
            {step === 0 ? (
              <div className="space-y-5 p-5 lg:p-6">
                <div>
                  <Label htmlFor="title">Research title</Label>
                  <Input
                    id="title"
                    value={form.title}
                    invalid={Boolean(errors.title)}
                    placeholder="e.g. Retrieval-Augmented Generation for Scientific Literature"
                    onChange={(event) =>
                      setForm((current) => ({ ...current, title: event.target.value }))
                    }
                  />
                  {errors.title ? (
                    <FieldHint tone="error">{errors.title}</FieldHint>
                  ) : (
                    <FieldHint>Shown across the dashboard, library and exports.</FieldHint>
                  )}
                </div>

                <div>
                  <Label htmlFor="domain">Research domain</Label>
                  <Select
                    id="domain"
                    options={DOMAIN_OPTIONS}
                    value={form.domain}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        domain: event.target.value as ResearchDomain,
                      }))
                    }
                  />
                  <FieldHint>Steers source selection and the relevance model.</FieldHint>
                </div>

                <div>
                  <Label htmlFor="objective">Objective</Label>
                  <Textarea
                    id="objective"
                    rows={5}
                    value={form.objective}
                    invalid={Boolean(errors.objective)}
                    placeholder="What question should the agents answer? Include the decision this research feeds into — the orchestrator expands this into sub-queries."
                    onChange={(event) =>
                      setForm((current) => ({ ...current, objective: event.target.value }))
                    }
                  />
                  {errors.objective ? (
                    <FieldHint tone="error">{errors.objective}</FieldHint>
                  ) : (
                    <FieldHint>{form.objective.trim().length} characters — 30 minimum.</FieldHint>
                  )}
                </div>

                <div>
                  <Label htmlFor="tags">Tags</Label>
                  <div className="flex gap-2">
                    <Input
                      id="tags"
                      value={tagDraft}
                      placeholder="Add a tag and press Enter"
                      onChange={(event) => setTagDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          addTag();
                        }
                      }}
                    />
                    <Button type="button" onClick={addTag} variant="secondary">
                      Add
                    </Button>
                  </div>
                  {form.tags.length ? (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {form.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs text-fg-secondary"
                        >
                          {tag}
                          <button
                            type="button"
                            onClick={() =>
                              setForm((current) => ({
                                ...current,
                                tags: current.tags.filter((item) => item !== tag),
                              }))
                            }
                            aria-label={`Remove tag ${tag}`}
                            className="text-fg-muted transition-colors hover:text-critical"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            ) : null}

            {step === 1 ? (
              <div className="space-y-6 p-5 lg:p-6">
                <div>
                  <Label>Research depth</Label>
                  <div className="grid gap-3 md:grid-cols-3">
                    {DEPTH_OPTIONS.map((option) => {
                      const active = option.value === form.depth;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          onClick={() =>
                            setForm((current) => ({
                              ...current,
                              depth: option.value as ResearchDepth,
                            }))
                          }
                          className={cn(
                            'rounded-xl border p-4 text-left transition-all duration-200',
                            active
                              ? 'border-[var(--brand)] bg-brand-soft shadow-[0_10px_30px_-18px_var(--brand)]'
                              : 'border-line bg-surface-2/40 hover:border-line-strong hover:bg-surface-2',
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[13.5px] font-semibold text-fg">
                              {option.label}
                            </span>
                            {active ? <Check className="h-4 w-4 text-brand" aria-hidden /> : null}
                          </div>
                          <p className="mt-1.5 text-xs leading-relaxed text-fg-secondary">
                            {option.description}
                          </p>
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            <Badge variant="outline" icon={<BookOpen className="h-3 w-3" />}>
                              {option.papers}
                            </Badge>
                            <Badge variant="outline" icon={<Gauge className="h-3 w-3" />}>
                              {option.runtime}
                            </Badge>
                            <Badge variant="brand">{option.credits} credits</Badge>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <Label htmlFor="yearFrom">Published from</Label>
                    <Input
                      id="yearFrom"
                      type="number"
                      min={1950}
                      max={CURRENT_YEAR}
                      value={form.filters.yearFrom}
                      invalid={Boolean(errors.yearFrom)}
                      onChange={(event) =>
                        patchFilters({ yearFrom: Number(event.target.value) || CURRENT_YEAR - 5 })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="yearTo">Published to</Label>
                    <Input
                      id="yearTo"
                      type="number"
                      min={1950}
                      max={CURRENT_YEAR + 1}
                      value={form.filters.yearTo}
                      onChange={(event) =>
                        patchFilters({ yearTo: Number(event.target.value) || CURRENT_YEAR })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="minCitations">Minimum citations</Label>
                    <Input
                      id="minCitations"
                      type="number"
                      min={0}
                      value={form.filters.minCitations}
                      onChange={(event) =>
                        patchFilters({ minCitations: Math.max(0, Number(event.target.value)) })
                      }
                    />
                  </div>
                  <div>
                    <Label htmlFor="paperLimit">
                      Paper limit
                      <span className="tabular ml-2 font-semibold text-fg">
                        {form.filters.paperLimit}
                      </span>
                    </Label>
                    <input
                      id="paperLimit"
                      type="range"
                      min={5}
                      max={200}
                      step={5}
                      value={form.filters.paperLimit}
                      onChange={(event) => patchFilters({ paperLimit: Number(event.target.value) })}
                      className="mt-3 w-full accent-[var(--brand)]"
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
                  {errors.sources ? <FieldHint tone="error">{errors.sources}</FieldHint> : null}
                </div>

                <div className="grid gap-4 rounded-xl border border-line bg-surface-2/40 p-4 md:grid-cols-3">
                  <Switch
                    checked={form.filters.includePreprints}
                    onChange={(checked) => patchFilters({ includePreprints: checked })}
                    label="Include preprints"
                    description="arXiv and bioRxiv, not yet peer reviewed."
                  />
                  <Switch
                    checked={form.filters.includeDatasets}
                    onChange={(checked) => patchFilters({ includeDatasets: checked })}
                    label="Discover datasets"
                    description="Runs the Dataset Agent alongside retrieval."
                  />
                  <Switch
                    checked={form.filters.includeCodeOnly}
                    onChange={(checked) => patchFilters({ includeCodeOnly: checked })}
                    label="Code available only"
                    description="Keep papers with a public implementation."
                  />
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-6 p-5 lg:p-6">
                <div>
                  <Label>Provider</Label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {(Object.keys(PROVIDER_LABELS) as ModelProvider[]).map((provider) => {
                      const active = provider === form.model.provider;
                      return (
                        <button
                          key={provider}
                          type="button"
                          onClick={() => selectProvider(provider)}
                          className={cn(
                            'rounded-xl border px-4 py-3 text-left transition-all',
                            active
                              ? 'border-[var(--brand)] bg-brand-soft'
                              : 'border-line bg-surface-2/40 hover:border-line-strong hover:bg-surface-2',
                          )}
                        >
                          <span className="flex items-center justify-between">
                            <span className="text-[13.5px] font-semibold text-fg">
                              {PROVIDER_LABELS[provider]}
                            </span>
                            {active ? <Check className="h-4 w-4 text-brand" aria-hidden /> : null}
                          </span>
                          <span className="mt-1 block text-[11px] text-fg-muted">
                            {MODEL_OPTIONS.filter((option) => option.provider === provider).length}{' '}
                            models available
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <Label htmlFor="model">Model</Label>
                  <Select
                    id="model"
                    value={form.model.model}
                    options={modelsForProvider.map((option) => ({
                      value: option.id,
                      label: `${option.label}${option.recommended ? ' · recommended' : ''}`,
                    }))}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        model: { ...current.model, model: event.target.value },
                      }))
                    }
                  />
                  {(() => {
                    const selected = MODEL_OPTIONS.find((option) => option.id === form.model.model);
                    if (!selected) return null;
                    return (
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <Badge variant="outline">
                          {compactNumber(selected.contextWindow)} token context
                        </Badge>
                        <Badge variant="outline">
                          ${selected.costPer1kTokens.toFixed(5)} / 1k tokens
                        </Badge>
                        <span className="text-xs text-fg-muted">{selected.description}</span>
                      </div>
                    );
                  })()}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="temperature">
                      Temperature
                      <span className="tabular ml-2 font-semibold text-fg">
                        {form.model.temperature.toFixed(2)}
                      </span>
                    </Label>
                    <input
                      id="temperature"
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={form.model.temperature}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          model: { ...current.model, temperature: Number(event.target.value) },
                        }))
                      }
                      className="mt-3 w-full accent-[var(--brand)]"
                    />
                    <FieldHint>
                      Low values keep the synopsis close to the retrieved evidence.
                    </FieldHint>
                  </div>
                  <div>
                    <Label htmlFor="maxTokens">Max output tokens</Label>
                    <Input
                      id="maxTokens"
                      type="number"
                      min={1024}
                      max={32768}
                      step={512}
                      value={form.model.maxTokens}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          model: { ...current.model, maxTokens: Number(event.target.value) },
                        }))
                      }
                    />
                    <FieldHint>Caps the synopsis length per section.</FieldHint>
                  </div>
                </div>

                {/* Review */}
                <Card glass={false} className="border-dashed">
                  <CardHeader>
                    <CardTitle>Review</CardTitle>
                    <Badge variant="brand">{depth.credits} credits</Badge>
                  </CardHeader>
                  <CardContent>
                    <dl className="grid gap-2.5 sm:grid-cols-2">
                      <Row label="Title" value={form.title || '—'} />
                      <Row
                        label="Domain"
                        value={
                          DOMAIN_OPTIONS.find((option) => option.value === form.domain)?.label ?? '—'
                        }
                      />
                      <Row label="Depth" value={depth.label} />
                      <Row label="Years" value={`${form.filters.yearFrom} – ${form.filters.yearTo}`} />
                      <Row label="Paper cap" value={String(form.filters.paperLimit)} />
                      <Row label="Sources" value={form.filters.sources.join(', ') || '—'} />
                      <Row
                        label="Agents"
                        value={
                          form.filters.includeDatasets
                            ? 'Paper · Internet · Dataset · Tech Stack · Synthesis'
                            : 'Paper · Internet · Tech Stack · Synthesis'
                        }
                      />
                      <Row
                        label="Model"
                        value={`${PROVIDER_LABELS[form.model.provider]} · ${
                          MODEL_OPTIONS.find((option) => option.id === form.model.model)?.label ?? ''
                        }`}
                      />
                    </dl>
                  </CardContent>
                </Card>
              </div>
            ) : null}
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
          <Button
            variant="ghost"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
            disabled={step === 0}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Back
          </Button>

          <div className="flex items-center gap-2.5">
            <span className="hidden text-xs text-fg-muted sm:block">
              Step {step + 1} of {STEPS.length}
            </span>
            {step < STEPS.length - 1 ? (
              <Button variant="primary" onClick={next}>
                Continue
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            ) : (
              <Button variant="primary" onClick={launch} loading={createSession.isPending}>
                <Rocket className="h-4 w-4" aria-hidden />
                Launch agents
              </Button>
            )}
          </div>
        </div>
      </Card>

      <p className="mt-4 flex items-center gap-2 text-xs text-fg-muted">
        <Database className="h-3.5 w-3.5" aria-hidden />
        Retrieved papers are embedded into the workspace vector index so the RAG assistant can
        answer follow-up questions.
      </p>
    </PageContainer>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line pb-2 last:border-0">
      <dt className="shrink-0 text-xs text-fg-muted">{label}</dt>
      <dd className="min-w-0 truncate text-right text-[13px] text-fg">{value}</dd>
    </div>
  );
}
