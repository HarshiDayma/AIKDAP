import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import researchApi from '@/services/research';
import type {
  ApiKeyProvider,
  CreateResearchInput,
  ExportFormat,
  LibraryQuery,
  UserSettings,
} from '@/types';

export const queryKeys = {
  agentPipeline: ['agent-pipeline'] as const,
  dashboard: ['dashboard'] as const,
  sessions: (query: LibraryQuery) => ['sessions', query] as const,
  session: (id: string) => ['session', id] as const,
  chat: (id: string) => ['chat', id] as const,
  notifications: ['notifications'] as const,
  settings: ['settings'] as const,
  workspaces: ['workspaces'] as const,
};

/** The Research Agent workspace's pipeline strip — static, so it barely refetches. */
export function useAgentPipeline() {
  return useQuery({
    queryKey: queryKeys.agentPipeline,
    queryFn: () => researchApi.getAgentPipeline(),
    staleTime: 5 * 60_000,
  });
}

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => researchApi.getDashboard(),
    refetchInterval: 30_000,
  });
}

export function useSessions(query: LibraryQuery = {}) {
  return useQuery({
    queryKey: queryKeys.sessions(query),
    queryFn: () => researchApi.listSessions(query),
  });
}

export function useSession(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.session(id ?? ''),
    queryFn: () => researchApi.getSession(id!),
    enabled: Boolean(id),
  });
}

export function useCreateSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateResearchInput) => researchApi.createSession(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useDeleteSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => researchApi.deleteSession(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useToggleStar() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => researchApi.toggleStar(id),
    onSuccess: (session) => {
      queryClient.invalidateQueries({ queryKey: ['sessions'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.session(session.id) });
    },
  });
}

export function useExportSession() {
  return useMutation({
    mutationFn: ({ sessionId, format }: { sessionId: string; format: ExportFormat }) =>
      researchApi.exportSession(sessionId, format),
  });
}

export function useChat(sessionId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.chat(sessionId ?? ''),
    queryFn: () => researchApi.getChat(sessionId!),
    enabled: Boolean(sessionId),
  });
}

export function useAskRag(sessionId: string) {
  return useMutation({
    mutationFn: (question: string) => researchApi.askRag(sessionId, question),
  });
}

export function useNotifications() {
  return useQuery({
    queryKey: queryKeys.notifications,
    queryFn: () => researchApi.getNotifications(),
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => researchApi.markNotificationsRead(),
    onSuccess: (notifications) => {
      queryClient.setQueryData(queryKeys.notifications, notifications);
    },
  });
}

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => researchApi.getSettings(),
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<UserSettings>) => researchApi.updateSettings(patch),
    onSuccess: (settings) => queryClient.setQueryData(queryKeys.settings, settings),
  });
}

export function useSaveApiKey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ provider, key }: { provider: ApiKeyProvider; key: string }) =>
      researchApi.saveApiKey(provider, key),
    onSuccess: (settings) => queryClient.setQueryData(queryKeys.settings, settings),
  });
}
