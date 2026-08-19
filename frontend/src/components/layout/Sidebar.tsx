import { NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BarChart3,
  Bot,
  Check,
  ChevronsLeft,
  ChevronsRight,
  LayoutDashboard,
  Library,
  Plus,
  Settings as SettingsIcon,
  Sparkles,
} from 'lucide-react';
import { cn, compactNumber } from '@/lib/utils';
import { APP_NAME } from '@/lib/constants';
import { useLayout } from '@/context/layout';
import { useApiStatus } from '@/hooks/useApiStatus';
import { useDashboard } from '@/hooks/useResearch';
import { Dropdown, DropdownItem, DropdownLabel } from '@/components/ui/dropdown';
import { Tooltip } from '@/components/ui/tooltip';
import { Progress } from '@/components/ui/progress';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/agents', label: 'Research Agents', icon: Bot, end: false },
  { to: '/research/new', label: 'New Research', icon: Plus, end: false },
  { to: '/library', label: 'Library', icon: Library, end: false },
  { to: '/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/settings', label: 'Settings', icon: SettingsIcon, end: false },
];

const CONNECTION_COPY = {
  mock: { label: 'Demo data', tone: 'text-warning', dot: 'bg-warning', hint: 'Mock API — set VITE_USE_MOCK_API=false to use the backend' },
  online: { label: 'API connected', tone: 'text-good', dot: 'bg-good', hint: 'FastAPI backend reachable' },
  offline: { label: 'API offline', tone: 'text-critical', dot: 'bg-critical', hint: 'Cannot reach the backend — check that it is running' },
} as const;

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { sidebarCollapsed, toggleSidebar, workspace, setWorkspace, workspaces } = useLayout();
  const { data: health } = useApiStatus();
  const { data: dashboard } = useDashboard();

  const collapsed = sidebarCollapsed;
  const connection = CONNECTION_COPY[health?.state ?? 'mock'];
  const credits = dashboard?.credits;

  return (
    <aside
      className={cn(
        'glass flex h-full flex-col border-r border-line transition-[width] duration-300 ease-out',
        collapsed ? 'w-[76px]' : 'w-[264px]',
      )}
    >
      {/* Brand */}
      <div className="flex h-16 items-center gap-2.5 px-4">
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[linear-gradient(135deg,var(--brand),var(--accent))] shadow-[0_6px_18px_-6px_var(--brand)]">
          <Sparkles className="h-4.5 w-4.5 text-white" aria-hidden />
        </span>
        <AnimatePresence initial={false}>
          {!collapsed ? (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.18 }}
              className="min-w-0"
            >
              <p className="truncate text-[15px] font-semibold tracking-tight text-fg">
                {APP_NAME}
              </p>
              <p className="truncate text-[11px] text-fg-muted">Research workspace</p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>

      {/* Workspace switcher */}
      <div className={cn('px-3 pb-3', collapsed && 'px-2.5')}>
        <Dropdown
          align="start"
          trigger={({ toggle, open }) => (
            <Tooltip
              content={workspace.name}
              side="right"
              disabled={!collapsed}
              wrapperClassName="w-full"
            >
              <button
                type="button"
                onClick={toggle}
                aria-expanded={open}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-lg border border-line bg-surface-2/60 px-2.5 py-2 text-left transition-colors hover:border-line-strong hover:bg-surface-2',
                  collapsed && 'justify-center px-0',
                )}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-brand-soft text-[11px] font-semibold text-brand">
                  {workspace.name.slice(0, 2).toUpperCase()}
                </span>
                {!collapsed ? (
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-fg">
                      {workspace.name}
                    </span>
                    <span className="block truncate text-[11px] text-fg-muted">
                      {workspace.plan} · {workspace.members} member
                      {workspace.members === 1 ? '' : 's'}
                    </span>
                  </span>
                ) : null}
              </button>
            </Tooltip>
          )}
        >
          {(close) => (
            <>
              <DropdownLabel>Workspaces</DropdownLabel>
              {workspaces.map((item) => (
                <DropdownItem
                  key={item.id}
                  active={item.id === workspace.id}
                  onClick={() => {
                    setWorkspace(item);
                    close();
                  }}
                  icon={
                    item.id === workspace.id ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <span className="h-3.5 w-3.5" />
                    )
                  }
                >
                  {item.name}
                </DropdownItem>
              ))}
            </>
          )}
        </Dropdown>
      </div>

      {/* Navigation */}
      {/* Flex column, not space-y: the tooltip wrappers are inline-level. */}
      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3" aria-label="Primary">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <Tooltip
              key={item.to}
              content={item.label}
              side="right"
              disabled={!collapsed}
              wrapperClassName="w-full"
            >
              <NavLink
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'group relative flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-[13.5px] font-medium transition-colors duration-200',
                    isActive
                      ? 'bg-brand-soft text-fg'
                      : 'text-fg-secondary hover:bg-surface-2 hover:text-fg',
                    collapsed && 'justify-center px-0',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive ? (
                      <motion.span
                        layoutId="sidebar-active"
                        transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                        className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-[linear-gradient(180deg,var(--brand),var(--accent))]"
                      />
                    ) : null}
                    <Icon
                      className={cn('h-4.5 w-4.5 shrink-0', isActive ? 'text-brand' : '')}
                      aria-hidden
                    />
                    {!collapsed ? <span className="truncate">{item.label}</span> : null}
                  </>
                )}
              </NavLink>
            </Tooltip>
          );
        })}
      </nav>

      {/* Credits meter */}
      {!collapsed && credits ? (
        <div className="mx-3 mb-3 rounded-xl border border-line bg-surface-2/50 p-3">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-fg-muted">
              Research credits
            </span>
            <span className="tabular text-[11px] text-fg-secondary">
              {compactNumber(credits.used)} / {compactNumber(credits.total)}
            </span>
          </div>
          <Progress
            value={(credits.used / credits.total) * 100}
            tone={credits.used / credits.total > 0.85 ? 'warning' : 'brand'}
          />
          <p className="mt-2 text-[11px] text-fg-muted">{credits.plan}</p>
        </div>
      ) : null}

      {/* Connection + collapse */}
      <div className={cn('border-t border-line px-3 py-3', collapsed && 'px-2')}>
        <Tooltip content={connection.hint} side="right" wrapperClassName="w-full">
          <span
            className={cn(
              'flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5',
              collapsed && 'justify-center px-0',
            )}
          >
            <span className={cn('h-2 w-2 shrink-0 rounded-full', connection.dot)} aria-hidden />
            {!collapsed ? (
              <span className={cn('truncate text-[12px] font-medium', connection.tone)}>
                {connection.label}
              </span>
            ) : null}
          </span>
        </Tooltip>

        <button
          type="button"
          onClick={toggleSidebar}
          className={cn(
            'mt-1 flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg',
            collapsed && 'justify-center px-0',
          )}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <ChevronsRight className="h-4 w-4" aria-hidden />
          ) : (
            <>
              <ChevronsLeft className="h-4 w-4" aria-hidden />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
