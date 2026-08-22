/**
 * The single API surface the UI talks to.
 *
 * Each method routes to the mock implementation or to the FastAPI backend based
 * on `USE_MOCK_API`, so components never branch on it themselves.
 */
import api, { USE_MOCK_API } from './api';
import * as mock from './mock';
import { subscribeToRun, cancelRun } from './mock/simulator';
import type {
  AgentPipeline,
  AgentStreamEvent,
  AppNotification,
  ApiKeyProvider,
  ChatMessage,
  CreateResearchInput,
  DashboardOverview,
  ExportFormat,
  ExportJob,
  LibraryQuery,
  Paginated,
  ResearchSession,
  ResearchSessionDetail,
  UserSettings,
  Workspace,
} from '@/types';

export const researchApi = {
  /** Read-only pipeline capability list, sourced from the backend's own
   * agent registry (`GET /api/agents`) — never hand-authored, so the
   * Research Agent workspace can't describe an agent that isn't real. */
  async getAgentPipeline(): Promise<AgentPipeline> {
    if (USE_MOCK_API) return mock.getAgentPipeline();
    const { data } = await api.get<AgentPipeline>('/api/agents');
    return data;
  },

  async getDashboard(): Promise<DashboardOverview> {
    if (USE_MOCK_API) return mock.getDashboard();
    const { data } = await api.get<DashboardOverview>('/api/dashboard');
    return data;
  },

  async listSessions(query: LibraryQuery = {}): Promise<Paginated<ResearchSession>> {
    if (USE_MOCK_API) return mock.listSessions(query);
    const { data } = await api.get<Paginated<ResearchSession>>('/api/research-sessions', {
      params: query,
    });
    return data;
  },

  async getSession(id: string): Promise<ResearchSessionDetail> {
    if (USE_MOCK_API) return mock.getSession(id);
    const { data } = await api.get<ResearchSessionDetail>(`/api/research-sessions/${id}`);
    return data;
  },

  async createSession(input: CreateResearchInput): Promise<ResearchSession> {
    if (USE_MOCK_API) return mock.createSession(input);
    const { data } = await api.post<ResearchSession>('/api/research-sessions', input);
    return data;
  },

  async deleteSession(id: string): Promise<void> {
    if (USE_MOCK_API) return mock.deleteSession(id);
    await api.delete(`/api/research-sessions/${id}`);
  },

  async toggleStar(id: string): Promise<ResearchSession> {
    if (USE_MOCK_API) return mock.toggleStar(id);
    const { data } = await api.post<ResearchSession>(`/api/research-sessions/${id}/star`);
    return data;
  },

  async exportSession(sessionId: string, format: ExportFormat): Promise<ExportJob> {
    if (USE_MOCK_API) return mock.exportSession(sessionId, format);
    const { data } = await api.post<ExportJob>(`/api/research-sessions/${sessionId}/export`, {
      format,
    });
    return data;
  },

  async getChat(sessionId: string): Promise<ChatMessage[]> {
    if (USE_MOCK_API) return mock.getChat(sessionId);
    const { data } = await api.get<ChatMessage[]>(`/api/research-sessions/${sessionId}/chat`);
    return data;
  },

  async askRag(sessionId: string, question: string): Promise<ChatMessage> {
    if (USE_MOCK_API) return mock.askRag(sessionId, question);
    const { data } = await api.post<ChatMessage>(`/api/research-sessions/${sessionId}/chat`, {
      question,
    });
    return data;
  },

  async getNotifications(): Promise<AppNotification[]> {
    if (USE_MOCK_API) return mock.getNotifications();
    const { data } = await api.get<AppNotification[]>('/api/notifications');
    return data;
  },

  async markNotificationsRead(): Promise<AppNotification[]> {
    if (USE_MOCK_API) return mock.markNotificationsRead();
    const { data } = await api.post<AppNotification[]>('/api/notifications/read');
    return data;
  },

  async getWorkspaces(): Promise<Workspace[]> {
    if (USE_MOCK_API) return mock.getWorkspaces();
    const { data } = await api.get<Workspace[]>('/api/workspaces');
    return data;
  },

  async getSettings(): Promise<UserSettings> {
    if (USE_MOCK_API) return mock.getSettings();
    const { data } = await api.get<UserSettings>('/api/settings');
    return data;
  },

  async updateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
    if (USE_MOCK_API) return mock.updateSettings(patch);
    const { data } = await api.patch<UserSettings>('/api/settings', patch);
    return data;
  },

  async saveApiKey(provider: ApiKeyProvider, key: string): Promise<UserSettings> {
    if (USE_MOCK_API) return mock.saveApiKey(provider, key);
    const { data } = await api.put<UserSettings>(`/api/settings/api-keys/${provider}`, { key });
    return data;
  },

  /**
   * Live agent execution stream. Mock mode drives the simulator; production
   * consumes server-sent events from the orchestrator.
   * Returns an unsubscribe function.
   */
  subscribeToAgents(
    sessionId: string,
    onEvent: (event: AgentStreamEvent) => void,
  ): () => void {
    if (USE_MOCK_API) {
      let settled = false;
      return subscribeToRun(sessionId, (event) => {
        if (event.status === 'completed' && !settled) {
          settled = true;
          mock.completeSession(sessionId);
        }
        onEvent(event);
      });
    }

    const source = new EventSource(
      `${api.defaults.baseURL}/api/research-sessions/${sessionId}/stream`,
    );
    source.onmessage = (message) => {
      try {
        onEvent(JSON.parse(message.data) as AgentStreamEvent);
      } catch {
        /* ignore malformed frames */
      }
    };
    return () => source.close();
  },

  async cancelRun(sessionId: string): Promise<void> {
    if (USE_MOCK_API) {
      cancelRun(sessionId);
      return;
    }
    await api.post(`/api/research-sessions/${sessionId}/cancel`);
  },
};

export default researchApi;
