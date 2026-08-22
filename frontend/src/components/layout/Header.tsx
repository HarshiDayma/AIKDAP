import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Coins,
  Info,
  LogOut,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  XCircle,
} from 'lucide-react';
import { cn, compactNumber, formatRelativeTime } from '@/lib/utils';
import { useLayout } from '@/context/layout';
import { useTheme } from '@/context/theme';
import { useDashboard, useMarkNotificationsRead, useNotifications, useSettings } from '@/hooks/useResearch';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { Dropdown, DropdownItem, DropdownLabel, DropdownSeparator } from '@/components/ui/dropdown';
import { Tooltip } from '@/components/ui/tooltip';
import { Progress } from '@/components/ui/progress';
import type { LogLevel } from '@/types';

const LEVEL_ICON: Record<LogLevel, { icon: typeof Info; tone: string }> = {
  info: { icon: Info, tone: 'text-info' },
  success: { icon: CheckCircle2, tone: 'text-good' },
  warn: { icon: AlertTriangle, tone: 'text-warning' },
  error: { icon: XCircle, tone: 'text-critical' },
};

export function Header() {
  const { setMobileNavOpen, setSearchOpen } = useLayout();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { data: notifications } = useNotifications();
  const { data: dashboard } = useDashboard();
  const { data: settings } = useSettings();
  const markRead = useMarkNotificationsRead();

  const unread = notifications?.filter((item) => !item.read).length ?? 0;
  const credits = dashboard?.credits;
  const profile = settings?.profile;
  const usedPct = credits ? (credits.used / credits.total) * 100 : 0;

  return (
    <header className="glass sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-line px-4 lg:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={() => setMobileNavOpen(true)}
        aria-label="Open navigation"
      >
        <Menu className="h-4.5 w-4.5" />
      </Button>

      {/* Search */}
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="group flex h-9.5 flex-1 items-center gap-2.5 rounded-lg border border-line bg-surface-2/60 px-3 text-left text-sm text-fg-muted transition-colors hover:border-line-strong hover:bg-surface-2 md:max-w-md"
      >
        <Search className="h-4 w-4 shrink-0" aria-hidden />
        <span className="flex-1 truncate">Search research, papers, datasets…</span>
        <kbd className="hidden shrink-0 rounded border border-line px-1.5 py-0.5 font-mono text-[10px] md:block">
          ⌘K
        </kbd>
      </button>

      <div className="flex-1" />

      {/* Credits */}
      {credits ? (
        <Tooltip
          content={`${compactNumber(credits.used)} of ${compactNumber(credits.total)} credits used · resets ${formatRelativeTime(credits.resetsAt)}`}
          side="bottom"
        >
          <div className="hidden items-center gap-2.5 rounded-lg border border-line bg-surface-2/60 px-3 py-1.5 md:flex">
            <Coins className="h-4 w-4 text-accent" aria-hidden />
            <div className="w-24">
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-[11px] text-fg-muted">Credits</span>
                <span className="tabular text-[11px] font-medium text-fg">
                  {compactNumber(credits.total - credits.used)}
                </span>
              </div>
              <Progress value={usedPct} tone={usedPct > 85 ? 'warning' : 'brand'} />
            </div>
          </div>
        </Tooltip>
      ) : null}

      <Button variant="primary" size="sm" onClick={() => navigate('/research/new')}>
        <Plus className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">New research</span>
      </Button>

      {/* Notifications */}
      <Dropdown
        panelClassName="w-96"
        trigger={({ toggle }) => (
          <Button variant="ghost" size="icon" onClick={toggle} aria-label="Notifications">
            <span className="relative">
              <Bell className="h-4.5 w-4.5" />
              {unread > 0 ? (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[10px] font-semibold text-white">
                  {unread}
                </span>
              ) : null}
            </span>
          </Button>
        )}
      >
        {(close) => (
          <>
            <div className="flex items-center justify-between px-2.5 py-1.5">
              <DropdownLabel>Notifications</DropdownLabel>
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={() => markRead.mutate()}
                  className="text-[11px] font-medium text-brand hover:underline"
                >
                  Mark all read
                </button>
              ) : null}
            </div>
            <DropdownSeparator />
            <div className="max-h-96 overflow-y-auto">
              {(notifications ?? []).map((item) => {
                const { icon: Icon, tone } = LEVEL_ICON[item.level];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      close();
                      if (item.sessionId) navigate(`/research/${item.sessionId}`);
                    }}
                    className={cn(
                      'flex w-full items-start gap-3 rounded-lg px-2.5 py-2.5 text-left transition-colors hover:bg-surface-2',
                      !item.read && 'bg-brand-soft/40',
                    )}
                  >
                    <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', tone)} aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-fg">{item.title}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-fg-secondary">
                        {item.body}
                      </span>
                      <span className="mt-1 block text-[11px] text-fg-muted">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </span>
                  </button>
                );
              })}
              {!notifications?.length ? (
                <p className="px-3 py-6 text-center text-sm text-fg-muted">You're all caught up.</p>
              ) : null}
            </div>
          </>
        )}
      </Dropdown>

      {/* Theme */}
      <Tooltip content={theme === 'dark' ? 'Switch to light' : 'Switch to dark'} side="bottom">
        <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
        </Button>
      </Tooltip>

      {/* Profile */}
      <Dropdown
        trigger={({ toggle }) => (
          <button
            type="button"
            onClick={toggle}
            className="rounded-full transition-transform hover:scale-105"
            aria-label="Account menu"
          >
            <Avatar initials={profile?.initials ?? 'AM'} name={profile?.name} />
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="px-2.5 py-2">
              <p className="truncate text-sm font-medium text-fg">{profile?.name ?? 'Researcher'}</p>
              <p className="truncate text-xs text-fg-muted">{profile?.email ?? ''}</p>
            </div>
            <DropdownSeparator />
            <DropdownItem
              icon={<User className="h-4 w-4" />}
              onClick={() => {
                close();
                navigate('/settings');
              }}
            >
              Profile & settings
            </DropdownItem>
            <DropdownItem
              icon={<Coins className="h-4 w-4" />}
              onClick={() => {
                close();
                navigate('/settings');
              }}
            >
              Usage & billing
            </DropdownItem>
            <DropdownSeparator />
            <DropdownItem icon={<LogOut className="h-4 w-4" />} danger onClick={close}>
              <Link to="/login">Sign out</Link>
            </DropdownItem>
          </>
        )}
      </Dropdown>
    </header>
  );
}
