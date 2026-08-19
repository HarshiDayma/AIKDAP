import { createContext, useContext } from 'react';
import type { Workspace } from '@/types';

export interface LayoutContextValue {
  /** Desktop rail collapse. */
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  /** Mobile drawer. */
  mobileNavOpen: boolean;
  setMobileNavOpen: (open: boolean) => void;
  /** ⌘K command palette / global search. */
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  workspace: Workspace;
  setWorkspace: (workspace: Workspace) => void;
  workspaces: Workspace[];
}

export const LayoutContext = createContext<LayoutContextValue | null>(null);

export function useLayout(): LayoutContextValue {
  const value = useContext(LayoutContext);
  if (!value) throw new Error('useLayout must be used within <LayoutProvider>');
  return value;
}
