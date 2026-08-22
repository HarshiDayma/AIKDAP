import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Grid2x2,
  List,
  MoreVertical,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { PageContainer, PageHeader } from '@/components/layout/PageHeader';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Dialog } from '@/components/ui/dialog';
import { Dropdown, DropdownItem, DropdownSeparator } from '@/components/ui/dropdown';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Progress } from '@/components/ui/progress';
import { useDeleteSession, useSessions, useToggleStar } from '@/hooks/useResearch';
import { useToast } from '@/context/toast';
import { DEPTH_LABELS, DOMAIN_LABELS, DOMAIN_OPTIONS, STATUS_LABELS } from '@/lib/constants';
import { cn, formatNumber, formatRelativeTime } from '@/lib/utils';
import type { LibraryQuery, ResearchDomain, ResearchSession, ResearchStatus } from '@/types';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All statuses' },
  ...Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label })),
];

const SORT_OPTIONS = [
  { value: 'recent', label: 'Most recent' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'papers', label: 'Most papers' },
];

export default function Library() {
  const [search, setSearch] = useState('');
  const [domain, setDomain] = useState<ResearchDomain | 'all'>('all');
  const [status, setStatus] = useState<ResearchStatus | 'all'>('all');
  const [sort, setSort] = useState<NonNullable<LibraryQuery['sort']>>('recent');
  const [tag, setTag] = useState<string | undefined>();
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [pendingDelete, setPendingDelete] = useState<ResearchSession | null>(null);

  const query: LibraryQuery = { search, domain, status, sort, tag };
  const { data, isLoading } = useSessions(query);
  const toggleStar = useToggleStar();
  const deleteSession = useDeleteSession();
  const { toast } = useToast();
  const navigate = useNavigate();

  const sessions = useMemo(() => data?.items ?? [], [data]);

  const tags = useMemo(() => {
    const counts = new Map<string, number>();
    sessions.forEach((session) =>
      session.tags.forEach((item) => counts.set(item, (counts.get(item) ?? 0) + 1)),
    );
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  }, [sessions]);

  const filtersActive = search || domain !== 'all' || status !== 'all' || tag;

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await deleteSession.mutateAsync(pendingDelete.id);
    toast({
      title: 'Research deleted',
      description: `“${pendingDelete.title}” was removed from the library.`,
      variant: 'success',
    });
    setPendingDelete(null);
  };

  return (
    <PageContainer>
      <PageHeader
        title="Research library"
        description="Every run in this workspace — searchable, filterable and exportable."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-line bg-surface-2/60 p-1">
            <button
              type="button"
              onClick={() => setLayout('grid')}
              aria-label="Grid view"
              aria-pressed={layout === 'grid'}
              className={cn(
                'rounded-md p-1.5 transition-colors',
                layout === 'grid' ? 'bg-surface text-fg' : 'text-fg-muted hover:text-fg',
              )}
            >
              <Grid2x2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayout('list')}
              aria-label="List view"
              aria-pressed={layout === 'list'}
              className={cn(
                'rounded-md p-1.5 transition-colors',
                layout === 'list' ? 'bg-surface text-fg' : 'text-fg-muted hover:text-fg',
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {/* Filters */}
      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-60 flex-1">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search titles, objectives and tags…"
              aria-label="Search research"
              leadingIcon={<Search className="h-4 w-4" />}
            />
          </div>
          <div className="w-52">
            <Select
              aria-label="Filter by domain"
              value={domain}
              onChange={(event) => setDomain(event.target.value as ResearchDomain | 'all')}
              options={[{ value: 'all', label: 'All domains' }, ...DOMAIN_OPTIONS]}
            />
          </div>
          <div className="w-40">
            <Select
              aria-label="Filter by status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ResearchStatus | 'all')}
              options={STATUS_OPTIONS}
            />
          </div>
          <div className="w-40">
            <Select
              aria-label="Sort by"
              value={sort}
              onChange={(event) => setSort(event.target.value as NonNullable<LibraryQuery['sort']>)}
              options={SORT_OPTIONS}
            />
          </div>
          {filtersActive ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setDomain('all');
                setStatus('all');
                setTag(undefined);
              }}
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              Clear
            </Button>
          ) : null}
        </div>

        {tags.length ? (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
            <span className="mr-1 text-[11px] uppercase tracking-wider text-fg-muted">Tags</span>
            {tags.map(([name, count]) => (
              <button
                key={name}
                type="button"
                onClick={() => setTag(tag === name ? undefined : name)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-[11.5px] transition-colors',
                  tag === name
                    ? 'border-[var(--brand)] bg-brand-soft text-brand'
                    : 'border-line bg-surface-2/50 text-fg-secondary hover:border-line-strong hover:text-fg',
                )}
              >
                #{name}
                <span className="tabular ml-1.5 text-fg-muted">{count}</span>
              </button>
            ))}
          </div>
        ) : null}
      </Card>

      {/* Results */}
      {isLoading ? (
        <div className={cn('grid gap-4', layout === 'grid' && 'md:grid-cols-2 xl:grid-cols-3')}>
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-44" />
          ))}
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-5 w-5" />}
          title="No research matches those filters"
          description="Try a broader search, or start a new run."
          action={
            <Button variant="primary" onClick={() => navigate('/research/new')}>
              Start new research
            </Button>
          }
        />
      ) : (
        <>
          <p className="mb-3 text-xs text-fg-muted">
            {sessions.length} {sessions.length === 1 ? 'result' : 'results'}
          </p>

          <div className={cn('grid gap-4', layout === 'grid' && 'md:grid-cols-2 xl:grid-cols-3')}>
            {sessions.map((session, index) => (
              <motion.div
                key={session.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(index * 0.03, 0.2) }}
              >
                <Card interactive className="group flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={session.status} />
                      <Badge variant="outline">{DEPTH_LABELS[session.depth]}</Badge>
                    </div>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => toggleStar.mutate(session.id)}
                        aria-label={session.starred ? 'Unstar' : 'Star'}
                        className="rounded p-1 transition-colors"
                      >
                        <Star
                          className={cn(
                            'h-4 w-4',
                            session.starred
                              ? 'fill-warning text-warning'
                              : 'text-fg-muted hover:text-warning',
                          )}
                        />
                      </button>

                      <Dropdown
                        trigger={({ toggle }) => (
                          <button
                            type="button"
                            onClick={toggle}
                            aria-label="Research actions"
                            className="rounded p-1 text-fg-muted transition-colors hover:text-fg"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        )}
                      >
                        {(close) => (
                          <>
                            <DropdownItem
                              onClick={() => {
                                close();
                                navigate(`/research/${session.id}`);
                              }}
                            >
                              Open workspace
                            </DropdownItem>
                            <DropdownItem
                              onClick={() => {
                                close();
                                toggleStar.mutate(session.id);
                              }}
                            >
                              {session.starred ? 'Remove star' : 'Add star'}
                            </DropdownItem>
                            <DropdownSeparator />
                            <DropdownItem
                              danger
                              icon={<Trash2 className="h-4 w-4" />}
                              onClick={() => {
                                close();
                                setPendingDelete(session);
                              }}
                            >
                              Delete research
                            </DropdownItem>
                          </>
                        )}
                      </Dropdown>
                    </div>
                  </div>

                  <Link to={`/research/${session.id}`} className="mt-3 block min-w-0">
                    <h3 className="text-[15px] font-semibold leading-snug text-fg transition-colors group-hover:text-brand">
                      {session.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-fg-secondary">
                      {session.objective}
                    </p>
                  </Link>

                  {session.status === 'in_progress' ? (
                    <Progress value={session.progress} className="mt-3" />
                  ) : null}

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {session.tags.slice(0, 3).map((item) => (
                      <Badge key={item} variant="neutral">
                        #{item}
                      </Badge>
                    ))}
                    {session.tags.length > 3 ? (
                      <Badge variant="outline">+{session.tags.length - 3}</Badge>
                    ) : null}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-4 text-[11.5px] text-fg-muted">
                    <span>{DOMAIN_LABELS[session.domain]}</span>
                    <span aria-hidden>·</span>
                    <span className="tabular">
                      {formatNumber(session.metrics.papersAnalyzed)} papers
                    </span>
                    <span aria-hidden>·</span>
                    <span>{formatRelativeTime(session.updatedAt)}</span>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </>
      )}

      <Dialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        title="Delete this research?"
        description="The synopsis, paper matrix and indexed vectors for this run are removed. This cannot be undone."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleteSession.isPending}>
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete
            </Button>
          </>
        }
      >
        <p className="text-sm text-fg-secondary">{pendingDelete?.title}</p>
      </Dialog>
    </PageContainer>
  );
}
