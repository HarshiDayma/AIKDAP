import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Database,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Monitor,
  Moon,
  Save,
  Sun,
  User,
  XCircle,
} from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldHint, Input, Label } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabPanel } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { Avatar } from '@/components/ui/avatar';
import { useSaveApiKey, useSettings, useUpdateSettings } from '@/hooks/useResearch';
import { useTheme } from '@/context/theme';
import { useToast } from '@/context/toast';
import { MODEL_OPTIONS, PROVIDER_LABELS } from '@/lib/constants';
import { cn, formatNumber, formatRelativeTime } from '@/lib/utils';
import type {
  ApiKeyProvider,
  ConnectionState,
  ExportFormat,
  ModelProvider,
  UserSettings,
} from '@/types';

type SettingsTab = 'profile' | 'keys' | 'storage' | 'exports' | 'notifications';

const STATE_META: Record<
  ConnectionState,
  { label: string; variant: BadgeProps['variant']; icon: typeof CheckCircle2 }
> = {
  connected: { label: 'Connected', variant: 'success', icon: CheckCircle2 },
  not_configured: { label: 'Not configured', variant: 'neutral', icon: AlertTriangle },
  error: { label: 'Error', variant: 'danger', icon: XCircle },
};

export default function Settings() {
  const { data: settings, isLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const saveApiKey = useSaveApiKey();
  const { theme, setTheme } = useTheme();
  const { toast } = useToast();

  const [tab, setTab] = useState<SettingsTab>('profile');
  const [edited, setEdited] = useState<UserSettings | null>(null);
  const [keyDrafts, setKeyDrafts] = useState<Record<string, string>>({});
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  // Local edits shadow the fetched settings until they are saved.
  const draft = edited ?? settings ?? null;
  const setDraft = setEdited;

  if (isLoading || !draft) {
    return (
      <PageContainer className="max-w-[1100px]">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="mt-6 h-96 w-full" />
      </PageContainer>
    );
  }

  const persist = async (patch: Partial<UserSettings>, message: string) => {
    setDraft({ ...draft, ...patch });
    await updateSettings.mutateAsync(patch);
    toast({ title: message, variant: 'success' });
  };

  const storeKey = async (provider: ApiKeyProvider) => {
    const value = keyDrafts[provider]?.trim();
    if (!value) return;
    const next = await saveApiKey.mutateAsync({ provider, key: value });
    setDraft(next);
    setKeyDrafts((current) => ({ ...current, [provider]: '' }));
    toast({
      title: `${PROVIDER_LABELS[provider as ModelProvider] ?? provider} key saved`,
      description: 'The credential is stored encrypted on the backend.',
      variant: 'success',
    });
  };

  const providerModels = MODEL_OPTIONS.filter(
    (option) => option.provider === draft.defaultModel.provider,
  );

  return (
    <PageContainer className="max-w-[1100px]">
      <PageHeader
        title="Settings"
        description="Credentials, storage, export defaults and workspace preferences."
      />

      <Tabs
        value={tab}
        onChange={setTab}
        ariaLabel="Settings sections"
        className="mb-5"
        items={[
          { value: 'profile', label: 'Profile', icon: <User className="h-3.5 w-3.5" /> },
          { value: 'keys', label: 'API keys', icon: <KeyRound className="h-3.5 w-3.5" /> },
          { value: 'storage', label: 'Vector store', icon: <Database className="h-3.5 w-3.5" /> },
          { value: 'exports', label: 'Exports', icon: <Download className="h-3.5 w-3.5" /> },
          { value: 'notifications', label: 'Notifications', icon: <Bell className="h-3.5 w-3.5" /> },
        ]}
      />

      {/* Profile ---------------------------------------------------------- */}
      <TabPanel value="profile" active={tab === 'profile'}>
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Profile</CardTitle>
                <p className="mt-1 text-xs text-fg-muted">Shown on exports and shared research.</p>
              </div>
            </CardHeader>
            <CardContent>
              <div className="mb-5 flex items-center gap-4">
                <Avatar initials={draft.profile.initials} size="lg" name={draft.profile.name} />
                <div>
                  <p className="text-[15px] font-semibold text-fg">{draft.profile.name}</p>
                  <p className="text-[13px] text-fg-secondary">{draft.profile.role}</p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="name">Full name</Label>
                  <Input
                    id="name"
                    value={draft.profile.name}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        profile: { ...draft.profile, name: event.target.value },
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={draft.profile.email}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        profile: { ...draft.profile, email: event.target.value },
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="role">Role</Label>
                  <Input
                    id="role"
                    value={draft.profile.role}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        profile: { ...draft.profile, role: event.target.value },
                      })
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="organization">Organisation</Label>
                  <Input
                    id="organization"
                    value={draft.profile.organization}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        profile: { ...draft.profile, organization: event.target.value },
                      })
                    }
                  />
                </div>
              </div>

              <div className="mt-5">
                <Button
                  variant="primary"
                  loading={updateSettings.isPending}
                  onClick={() => persist({ profile: draft.profile }, 'Profile updated')}
                >
                  <Save className="h-4 w-4" aria-hidden />
                  Save profile
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Appearance</CardTitle>
                <p className="mt-1 text-xs text-fg-muted">
                  Dark is the primary theme; light is a selected counterpart, not an inversion.
                </p>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    { value: 'dark', label: 'Dark', icon: Moon },
                    { value: 'light', label: 'Light', icon: Sun },
                  ] as const
                ).map((option) => {
                  const Icon = option.icon;
                  const active = theme === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setTheme(option.value)}
                      className={cn(
                        'flex items-center gap-3 rounded-xl border p-4 text-left transition-colors',
                        active
                          ? 'border-[var(--brand)] bg-brand-soft'
                          : 'border-line bg-surface-2/40 hover:border-line-strong',
                      )}
                    >
                      <Icon className={cn('h-4.5 w-4.5', active ? 'text-brand' : 'text-fg-muted')} />
                      <span className="text-[13.5px] font-medium text-fg">{option.label}</span>
                    </button>
                  );
                })}
                <div className="flex items-center gap-3 rounded-xl border border-dashed border-line p-4 text-fg-muted">
                  <Monitor className="h-4.5 w-4.5" aria-hidden />
                  <span className="text-[13px]">System default applies on first visit</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Default model</CardTitle>
                <p className="mt-1 text-xs text-fg-muted">Pre-selected in the research wizard.</p>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Label htmlFor="defaultProvider">Provider</Label>
                  <Select
                    id="defaultProvider"
                    value={draft.defaultModel.provider}
                    options={Object.entries(PROVIDER_LABELS).map(([value, label]) => ({
                      value,
                      label,
                    }))}
                    onChange={(event) => {
                      const provider = event.target.value as ModelProvider;
                      const fallback = MODEL_OPTIONS.find((option) => option.provider === provider);
                      setDraft({
                        ...draft,
                        defaultModel: {
                          ...draft.defaultModel,
                          provider,
                          model: fallback?.id ?? draft.defaultModel.model,
                        },
                      });
                    }}
                  />
                </div>
                <div>
                  <Label htmlFor="defaultModel">Model</Label>
                  <Select
                    id="defaultModel"
                    value={draft.defaultModel.model}
                    options={providerModels.map((option) => ({
                      value: option.id,
                      label: option.label,
                    }))}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        defaultModel: { ...draft.defaultModel, model: event.target.value },
                      })
                    }
                  />
                </div>
              </div>
              <div className="mt-5">
                <Button
                  variant="primary"
                  loading={updateSettings.isPending}
                  onClick={() => persist({ defaultModel: draft.defaultModel }, 'Default model saved')}
                >
                  <Save className="h-4 w-4" aria-hidden />
                  Save default
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </TabPanel>

      {/* API keys --------------------------------------------------------- */}
      <TabPanel value="keys" active={tab === 'keys'}>
        <div className="space-y-4">
          {draft.apiKeys.map((entry) => {
            const meta = STATE_META[entry.state];
            const Icon = meta.icon;
            const show = revealed[entry.provider];
            return (
              <Card key={entry.provider} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-semibold text-fg">{entry.label}</h3>
                      <Badge variant={meta.variant} icon={<Icon className="h-3 w-3" />}>
                        {meta.label}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-fg-secondary">
                      {entry.note}
                    </p>
                    {entry.lastCheckedAt ? (
                      <p className="mt-1 text-[11px] text-fg-muted">
                        Last verified {formatRelativeTime(entry.lastCheckedAt)}
                      </p>
                    ) : null}
                  </div>
                  {entry.maskedKey ? (
                    <code className="rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 font-mono text-xs text-fg-secondary">
                      {entry.maskedKey}
                    </code>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <div className="min-w-64 flex-1">
                    <Label htmlFor={`key-${entry.provider}`}>
                      {entry.maskedKey ? 'Replace key' : 'Add key'}
                    </Label>
                    <Input
                      id={`key-${entry.provider}`}
                      type={show ? 'text' : 'password'}
                      autoComplete="off"
                      placeholder="Paste the API key…"
                      value={keyDrafts[entry.provider] ?? ''}
                      onChange={(event) =>
                        setKeyDrafts((current) => ({
                          ...current,
                          [entry.provider]: event.target.value,
                        }))
                      }
                      trailingSlot={
                        <button
                          type="button"
                          onClick={() =>
                            setRevealed((current) => ({
                              ...current,
                              [entry.provider]: !current[entry.provider],
                            }))
                          }
                          aria-label={show ? 'Hide key' : 'Show key'}
                          className="p-1 text-fg-muted transition-colors hover:text-fg"
                        >
                          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      }
                    />
                  </div>
                  <Button
                    variant="secondary"
                    loading={saveApiKey.isPending}
                    disabled={!keyDrafts[entry.provider]?.trim()}
                    onClick={() => storeKey(entry.provider)}
                  >
                    Save key
                  </Button>
                </div>
              </Card>
            );
          })}

          <p className="text-xs leading-relaxed text-fg-muted">
            Keys are sent to the AIKDAP backend and stored encrypted at rest. They are never
            included in exports or shared research links.
          </p>
        </div>
      </TabPanel>

      {/* Vector store ----------------------------------------------------- */}
      <TabPanel value="storage" active={tab === 'storage'}>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Vector store</CardTitle>
              <p className="mt-1 text-xs text-fg-muted">
                Backs semantic search and the RAG assistant.
              </p>
            </div>
            <Badge
              variant={STATE_META[draft.vectorStore.state].variant}
              icon={<CheckCircle2 className="h-3 w-3" />}
            >
              {STATE_META[draft.vectorStore.state].label}
            </Badge>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="storeKind">Backend</Label>
                <Select
                  id="storeKind"
                  value={draft.vectorStore.kind}
                  options={[
                    { value: 'faiss', label: 'FAISS (local development)' },
                    { value: 'qdrant', label: 'Qdrant (production)' },
                  ]}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      vectorStore: {
                        ...draft.vectorStore,
                        kind: event.target.value as 'faiss' | 'qdrant',
                      },
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="endpoint">Endpoint</Label>
                <Input
                  id="endpoint"
                  value={draft.vectorStore.endpoint}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      vectorStore: { ...draft.vectorStore, endpoint: event.target.value },
                    })
                  }
                />
                <FieldHint>Matches QDRANT_URL in your backend environment.</FieldHint>
              </div>
            </div>

            <dl className="mt-5 grid gap-3 sm:grid-cols-3">
              <StatBox label="Collection" value={draft.vectorStore.collection} />
              <StatBox label="Vectors" value={formatNumber(draft.vectorStore.vectors)} />
              <StatBox label="Dimensions" value={String(draft.vectorStore.dimensions)} />
            </dl>

            <div className="mt-5">
              <Button
                variant="primary"
                loading={updateSettings.isPending}
                onClick={() => persist({ vectorStore: draft.vectorStore }, 'Vector store updated')}
              >
                <Save className="h-4 w-4" aria-hidden />
                Save connection
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabPanel>

      {/* Exports ---------------------------------------------------------- */}
      <TabPanel value="exports" active={tab === 'exports'}>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Export preferences</CardTitle>
              <p className="mt-1 text-xs text-fg-muted">Defaults applied to every generated report.</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="defaultFormat">Default format</Label>
                <Select
                  id="defaultFormat"
                  value={draft.exportPreferences.defaultFormat}
                  options={[
                    { value: 'pdf', label: 'PDF report' },
                    { value: 'docx', label: 'Word (DOCX)' },
                    { value: 'markdown', label: 'Markdown' },
                    { value: 'json', label: 'JSON' },
                  ]}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      exportPreferences: {
                        ...draft.exportPreferences,
                        defaultFormat: event.target.value as ExportFormat,
                      },
                    })
                  }
                />
              </div>
              <div>
                <Label htmlFor="citationStyle">Citation style</Label>
                <Select
                  id="citationStyle"
                  value={draft.exportPreferences.citationStyle}
                  options={[
                    { value: 'ieee', label: 'IEEE' },
                    { value: 'apa', label: 'APA 7' },
                    { value: 'mla', label: 'MLA 9' },
                    { value: 'chicago', label: 'Chicago' },
                  ]}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      exportPreferences: {
                        ...draft.exportPreferences,
                        citationStyle: event.target
                          .value as UserSettings['exportPreferences']['citationStyle'],
                      },
                    })
                  }
                />
              </div>
            </div>

            <div className="mt-5 space-y-4 rounded-xl border border-line bg-surface-2/40 p-4">
              <Switch
                checked={draft.exportPreferences.includeAbstracts}
                onChange={(checked) =>
                  setDraft({
                    ...draft,
                    exportPreferences: { ...draft.exportPreferences, includeAbstracts: checked },
                  })
                }
                label="Include paper abstracts"
                description="Appends the full abstract for every paper in the matrix."
              />
              <Switch
                checked={draft.exportPreferences.includeCharts}
                onChange={(checked) =>
                  setDraft({
                    ...draft,
                    exportPreferences: { ...draft.exportPreferences, includeCharts: checked },
                  })
                }
                label="Render charts"
                description="Embeds the citation and domain distribution figures."
              />
              <Switch
                checked={draft.exportPreferences.includeRawCitations}
                onChange={(checked) =>
                  setDraft({
                    ...draft,
                    exportPreferences: { ...draft.exportPreferences, includeRawCitations: checked },
                  })
                }
                label="Attach raw BibTeX"
                description="Adds a machine-readable citation appendix."
              />
            </div>

            <div className="mt-5">
              <Button
                variant="primary"
                loading={updateSettings.isPending}
                onClick={() =>
                  persist({ exportPreferences: draft.exportPreferences }, 'Export preferences saved')
                }
              >
                <Save className="h-4 w-4" aria-hidden />
                Save preferences
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabPanel>

      {/* Notifications ---------------------------------------------------- */}
      <TabPanel value="notifications" active={tab === 'notifications'}>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Notifications</CardTitle>
              <p className="mt-1 text-xs text-fg-muted">When AIKDAP should reach out.</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Switch
                checked={draft.notifications.emailOnCompletion}
                onChange={(checked) =>
                  setDraft({
                    ...draft,
                    notifications: { ...draft.notifications, emailOnCompletion: checked },
                  })
                }
                label="Email me when a run completes"
                description="Includes the synopsis abstract and a link to the workspace."
              />
              <Switch
                checked={draft.notifications.agentFailures}
                onChange={(checked) =>
                  setDraft({
                    ...draft,
                    notifications: { ...draft.notifications, agentFailures: checked },
                  })
                }
                label="Alert me on agent failures"
                description="Rate limits, provider errors and cancelled branches."
              />
              <Switch
                checked={draft.notifications.weeklyDigest}
                onChange={(checked) =>
                  setDraft({
                    ...draft,
                    notifications: { ...draft.notifications, weeklyDigest: checked },
                  })
                }
                label="Weekly research digest"
                description="A Monday summary of workspace activity and new findings."
              />
            </div>

            <div className="mt-5">
              <Button
                variant="primary"
                loading={updateSettings.isPending}
                onClick={() =>
                  persist({ notifications: draft.notifications }, 'Notification settings saved')
                }
              >
                <Save className="h-4 w-4" aria-hidden />
                Save notifications
              </Button>
            </div>
          </CardContent>
        </Card>
      </TabPanel>
    </PageContainer>
  );
}

function StatBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface-2/40 p-3.5">
      <dt className="text-[11px] uppercase tracking-wider text-fg-muted">{label}</dt>
      <dd className="tabular mt-1 truncate text-[15px] font-semibold text-fg">{value}</dd>
    </div>
  );
}
