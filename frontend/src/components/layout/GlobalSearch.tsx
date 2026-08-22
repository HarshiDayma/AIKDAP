import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CornerDownLeft, FileText, Plus, Search, Settings as SettingsIcon } from 'lucide-react';
import { cn, formatRelativeTime } from '@/lib/utils';
import { DOMAIN_LABELS } from '@/lib/constants';
import { useLayout } from '@/context/layout';
import { useSessions } from '@/hooks/useResearch';
import { StatusBadge } from '@/components/shared/StatusBadge';

const QUICK_ACTIONS = [
  { id: 'new', label: 'Start a new research run', to: '/research/new', icon: Plus },
  { id: 'library', label: 'Open the research library', to: '/library', icon: FileText },
  { id: 'settings', label: 'Open settings', to: '/settings', icon: SettingsIcon },
];

/** ⌘K palette: quick actions plus search across saved research. */
export function GlobalSearch() {
  const { searchOpen, setSearchOpen } = useLayout();

  return createPortal(
    <AnimatePresence>
      {searchOpen ? <SearchPalette onClose={() => setSearchOpen(false)} /> : null}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * Mounted only while open, so query and cursor reset by unmounting rather than
 * by an effect that writes state on every open/close.
 */
function SearchPalette({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const navigate = useNavigate();
  const { data } = useSessions({});

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    const items = data?.items ?? [];

    const actions = (
      term ? QUICK_ACTIONS.filter((action) => action.label.toLowerCase().includes(term)) : QUICK_ACTIONS
    ).map((action) => ({ kind: 'action' as const, ...action }));

    const sessions = (
      term
        ? items.filter((session) =>
            `${session.title} ${session.objective} ${session.tags.join(' ')}`
              .toLowerCase()
              .includes(term),
          )
        : items.slice(0, 6)
    )
      .slice(0, 8)
      .map((session) => ({ kind: 'session' as const, ...session }));

    return [...actions, ...sessions];
  }, [data, query]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        setCursor((current) => Math.min(current + 1, results.length - 1));
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault();
        setCursor((current) => Math.max(current - 1, 0));
      }
      if (event.key === 'Enter') {
        const result = results[cursor];
        if (!result) return;
        onClose();
        navigate(result.kind === 'action' ? result.to : `/research/${result.id}`);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [results, cursor, navigate, onClose]);

  const open = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-100 flex items-start justify-center px-4 pt-[12vh]">
      <motion.div
        className="absolute inset-0 bg-[rgb(3_6_12_/_0.6)] backdrop-blur-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        onClick={onClose}
      />
      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="glass relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl shadow-[0_40px_90px_-30px_rgb(0_0_0_/_0.7)]"
        role="dialog"
        aria-label="Search"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <Search className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCursor(0);
            }}
            placeholder="Search research, papers and actions…"
            aria-label="Search research and actions"
            className="h-14 w-full bg-transparent text-[15px] text-fg placeholder:text-fg-muted focus:outline-none"
          />
          <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 text-[10px] text-fg-muted sm:block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[52vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-fg-muted">
              No matches for “{query}”.
            </p>
          ) : (
            results.map((result, index) => {
              const selected = index === cursor;

              if (result.kind === 'action') {
                const Icon = result.icon;
                return (
                  <button
                    key={result.id}
                    type="button"
                    onMouseEnter={() => setCursor(index)}
                    onClick={() => open(result.to)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                      selected ? 'bg-brand-soft text-fg' : 'text-fg-secondary',
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0 text-brand" aria-hidden />
                    <span className="flex-1 truncate">{result.label}</span>
                    {selected ? (
                      <CornerDownLeft className="h-3.5 w-3.5 text-fg-muted" aria-hidden />
                    ) : null}
                  </button>
                );
              }

              return (
                <button
                  key={result.id}
                  type="button"
                  onMouseEnter={() => setCursor(index)}
                  onClick={() => open(`/research/${result.id}`)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                    selected ? 'bg-brand-soft' : '',
                  )}
                >
                  <FileText className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-fg">{result.title}</span>
                    <span className="block truncate text-xs text-fg-muted">
                      {DOMAIN_LABELS[result.domain]} · updated{' '}
                      {formatRelativeTime(result.updatedAt)}
                    </span>
                  </span>
                  <StatusBadge status={result.status} />
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[11px] text-fg-muted">
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-line px-1 py-0.5">↑</kbd>
            <kbd className="rounded border border-line px-1 py-0.5">↓</kbd> navigate
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="rounded border border-line px-1 py-0.5">↵</kbd> open
          </span>
        </div>
      </motion.div>
    </div>
  );
}
