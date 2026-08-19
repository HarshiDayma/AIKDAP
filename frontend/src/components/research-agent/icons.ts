import {
  Brain,
  Compass,
  Cpu,
  Database,
  FileSearch,
  Globe,
  type LucideIcon,
} from 'lucide-react';

/**
 * Maps the semantic `icon` string the backend sends (`GET /api/agents`) to a
 * Lucide component. The backend can't ship a component reference, so it sends
 * a stable slug and this is the one place that slug is interpreted.
 */
export const AGENT_ICON_MAP: Record<string, LucideIcon> = {
  compass: Compass,
  'file-search': FileSearch,
  globe: Globe,
  database: Database,
  cpu: Cpu,
  brain: Brain,
};

export const DEFAULT_AGENT_ICON: LucideIcon = Compass;
