import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { STORAGE_KEYS } from '@/lib/constants';
import { WORKSPACES } from '@/services/mock/data';
import type { Workspace } from '@/types';
import { LayoutContext } from './layout';

function readCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(STORAGE_KEYS.sidebar) === 'true';
}

function readWorkspace(): Workspace {
  if (typeof window === 'undefined') return WORKSPACES[0];
  const storedId = window.localStorage.getItem(STORAGE_KEYS.workspace);
  return WORKSPACES.find((workspace) => workspace.id === storedId) ?? WORKSPACES[0];
}

export function LayoutProvider({ children }: { children: ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readCollapsed);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [workspace, setWorkspaceState] = useState<Workspace>(readWorkspace);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((current) => {
      window.localStorage.setItem(STORAGE_KEYS.sidebar, String(!current));
      return !current;
    });
  }, []);

  const setWorkspace = useCallback((next: Workspace) => {
    window.localStorage.setItem(STORAGE_KEYS.workspace, next.id);
    setWorkspaceState(next);
  }, []);

  // ⌘K / Ctrl+K opens search; Escape closes it. \ toggles the rail.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
      if ((event.metaKey || event.ctrlKey) && event.key === '\\') {
        event.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);

  const value = useMemo(
    () => ({
      sidebarCollapsed,
      toggleSidebar,
      mobileNavOpen,
      setMobileNavOpen,
      searchOpen,
      setSearchOpen,
      workspace,
      setWorkspace,
      workspaces: WORKSPACES,
    }),
    [sidebarCollapsed, toggleSidebar, mobileNavOpen, searchOpen, workspace, setWorkspace],
  );

  return <LayoutContext.Provider value={value}>{children}</LayoutContext.Provider>;
}
