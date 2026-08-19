/**
 * Mock API. Mirrors every endpoint the real FastAPI backend will expose, with
 * realistic latency and in-memory mutation so the whole product is usable
 * offline. `src/services/research.ts` picks between this and axios.
 */
import { sleep, uid } from '@/lib/utils';
import { AGENT_DEPENDENCIES, AGENT_META, AGENT_ORDER } from '@/lib/constants';
import type {
  AgentPipeline,
  AppNotification,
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
import {
  ACTIVITY,
  CHAT_FALLBACK,
  CHAT_RESPONSES,
  CHAT_SEED,
  CREDITS,
  KPIS,
  NOTIFICATIONS,
  SESSIONS,
  SESSION_DETAILS,
  SETTINGS,
  SYSTEM_HEALTH,
  WORKSPACES,
  idleAgents,
} from './data';
import { seedRunFromAgents, startRun } from './simulator';

/* -------------------------------------------------------------------------- */
/* In-memory store                                                            */
/* -------------------------------------------------------------------------- */

const store = {
  sessions: SESSIONS.map((session) => ({ ...session })),
  details: new Map<string, ResearchSessionDetail>(
    SESSION_DETAILS.map((detail) => [detail.id, { ...detail }]),
  ),
  chats: new Map<string, ChatMessage[]>([['rs_001', [...CHAT_SEED]]]),
  notifications: NOTIFICATIONS.map((n) => ({ ...n })),
  settings: { ...SETTINGS } as UserSettings,
};

// The demo's in-flight session keeps moving while the app is open.
seedRunFromAgents('rs_002', store.details.get('rs_002')!.agents);

const latency = (min = 180, max = 520) => sleep(min + Math.random() * (max - min));

/* -------------------------------------------------------------------------- */
/* Agent pipeline (static capability metadata, mirrors GET /api/agents)      */
/* -------------------------------------------------------------------------- */

export async function getAgentPipeline(): Promise<AgentPipeline> {
  await latency(80, 200);
  return {
    agents: AGENT_ORDER.map((key) => ({
      key,
      name: AGENT_META[key].name,
      role: AGENT_META[key].role,
      description: AGENT_META[key].description,
      icon: AGENT_META[key].icon,
      stage: AGENT_META[key].stage,
      dependsOn: AGENT_DEPENDENCIES[key],
      backendModules: AGENT_META[key].backendModules,
    })),
    executionOrder: AGENT_ORDER,
  };
}

/* -------------------------------------------------------------------------- */
/* Dashboard                                                                  */
/* -------------------------------------------------------------------------- */

export async function getDashboard(): Promise<DashboardOverview> {
  await latency();
  const activity = store.sessions.slice(0, 8).map((session) => ({
    id: `act_${session.id}`,
    sessionId: session.id,
    title: session.title,
    domain: session.domain,
    status: session.status,
    progress: session.progress,
    updatedAt: session.updatedAt,
    papers: session.metrics.papersAnalyzed,
    depth: session.depth,
  }));

  return {
    kpis: KPIS.map((kpi) =>
      kpi.id === 'kpi_researches' ? { ...kpi, value: store.sessions.length + 115 } : kpi,
    ),
    activity: activity.length ? activity : ACTIVITY,
    health: SYSTEM_HEALTH,
    credits: CREDITS,
  };
}

/* -------------------------------------------------------------------------- */
/* Sessions                                                                   */
/* -------------------------------------------------------------------------- */

export async function listSessions(query: LibraryQuery = {}): Promise<Paginated<ResearchSession>> {
  await latency(140, 380);
  const search = query.search?.trim().toLowerCase();

  let items = store.sessions.filter((session) => {
    if (query.domain && query.domain !== 'all' && session.domain !== query.domain) return false;
    if (query.status && query.status !== 'all' && session.status !== query.status) return false;
    if (query.tag && !session.tags.includes(query.tag)) return false;
    if (search) {
      const haystack = `${session.title} ${session.objective} ${session.tags.join(' ')}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }
    return true;
  });

  items = [...items].sort((a, b) => {
    switch (query.sort) {
      case 'oldest':
        return +new Date(a.updatedAt) - +new Date(b.updatedAt);
      case 'title':
        return a.title.localeCompare(b.title);
      case 'papers':
        return b.metrics.papersAnalyzed - a.metrics.papersAnalyzed;
      default:
        return +new Date(b.updatedAt) - +new Date(a.updatedAt);
    }
  });

  return { items, total: items.length, page: 1, pageSize: items.length };
}

export async function getSession(id: string): Promise<ResearchSessionDetail> {
  await latency();
  const detail = store.details.get(id);
  if (detail) return { ...detail };

  const session = store.sessions.find((item) => item.id === id);
  if (!session) throw new Error(`Research session ${id} not found`);

  // Library entries carry no heavy payload — return the shell.
  return {
    ...session,
    synopsis: null,
    papers: [],
    datasets: [],
    techStack: [],
    roadmap: [],
  };
}

export async function createSession(input: CreateResearchInput): Promise<ResearchSession> {
  await latency(260, 620);
  const now = new Date().toISOString();
  const session: ResearchSession = {
    id: uid('rs'),
    title: input.title,
    objective: input.objective,
    domain: input.domain,
    status: 'in_progress',
    depth: input.depth,
    progress: 0,
    tags: input.tags,
    starred: false,
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    owner: store.settings.profile.name,
    model: input.model,
    filters: input.filters,
    agents: idleAgents(),
    metrics: {
      papersAnalyzed: 0,
      datasetsFound: 0,
      webSources: 0,
      tokensUsed: 0,
      durationSeconds: 0,
      confidence: 0,
    },
  };

  store.sessions = [session, ...store.sessions];
  store.details.set(session.id, {
    ...session,
    synopsis: null,
    papers: [],
    datasets: [],
    techStack: [],
    roadmap: [],
  });

  // A deeper run takes longer — speed is inversely proportional to depth.
  const speed = input.depth === 'quick' ? 1.8 : input.depth === 'standard' ? 1.1 : 0.7;
  startRun(session.id, speed);

  return session;
}

/**
 * Called when a simulated run finishes so the session detail carries real
 * content. In production the backend owns this transition.
 */
export function completeSession(sessionId: string): void {
  const reference = store.details.get('rs_001')!;
  const detail = store.details.get(sessionId);
  const session = store.sessions.find((item) => item.id === sessionId);
  if (!detail || !session) return;

  const now = new Date().toISOString();

  // A run that already gathered its own results keeps them; a fresh one borrows
  // the reference payload so the workspace has something to render.
  const papers = detail.papers.length ? detail.papers : reference.papers;
  const datasets = detail.datasets.length ? detail.datasets : reference.datasets;
  const techStack = detail.techStack.length ? detail.techStack : reference.techStack;
  const roadmap = detail.roadmap.length ? detail.roadmap : reference.roadmap;

  const filled: ResearchSessionDetail = {
    ...detail,
    status: 'completed',
    progress: 100,
    updatedAt: now,
    completedAt: now,
    metrics: {
      papersAnalyzed: papers.length,
      datasetsFound: datasets.length,
      webSources: 21,
      tokensUsed: detail.metrics.tokensUsed || 148_600,
      durationSeconds: detail.metrics.durationSeconds || 640,
      confidence: 91,
    },
    synopsis: reference.synopsis
      ? { ...reference.synopsis, title: detail.title, generatedAt: now }
      : null,
    papers,
    datasets,
    techStack,
    roadmap,
  };

  store.details.set(sessionId, filled);
  Object.assign(session, {
    status: 'completed',
    progress: 100,
    updatedAt: now,
    completedAt: now,
    metrics: filled.metrics,
  });

  store.notifications = [
    {
      id: uid('ntf'),
      title: 'Synopsis ready',
      body: `“${detail.title}” finished with ${filled.metrics.papersAnalyzed} papers analysed.`,
      level: 'success',
      read: false,
      createdAt: now,
      sessionId,
    },
    ...store.notifications,
  ];
}

export async function deleteSession(id: string): Promise<void> {
  await latency(120, 300);
  store.sessions = store.sessions.filter((session) => session.id !== id);
  store.details.delete(id);
}

export async function toggleStar(id: string): Promise<ResearchSession> {
  await latency(80, 200);
  const session = store.sessions.find((item) => item.id === id);
  if (!session) throw new Error(`Research session ${id} not found`);
  session.starred = !session.starred;
  const detail = store.details.get(id);
  if (detail) detail.starred = session.starred;
  return { ...session };
}

/* -------------------------------------------------------------------------- */
/* Exports                                                                    */
/* -------------------------------------------------------------------------- */

export async function exportSession(
  sessionId: string,
  format: ExportFormat,
): Promise<ExportJob> {
  await latency(500, 1_100);
  return {
    id: uid('exp'),
    sessionId,
    format,
    status: 'ready',
    url: null,
    createdAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* RAG chat                                                                   */
/* -------------------------------------------------------------------------- */

export async function getChat(sessionId: string): Promise<ChatMessage[]> {
  await latency(100, 260);
  return store.chats.get(sessionId) ?? [...CHAT_SEED];
}

export async function askRag(sessionId: string, question: string): Promise<ChatMessage> {
  await latency(900, 1_800);
  const detail = store.details.get(sessionId);
  const papers = detail?.papers ?? [];
  const match = CHAT_RESPONSES.find((response) => response.match.test(question));

  const sources = (match?.sources ?? papers.slice(0, 2).map((paper) => paper.id))
    .map((paperId) => papers.find((paper) => paper.id === paperId))
    .filter((paper): paper is NonNullable<typeof paper> => Boolean(paper))
    .map((paper) => ({
      id: uid('src'),
      title: paper.title,
      snippet: paper.keyFindings[0] ?? paper.abstract.slice(0, 160),
      score: paper.relevance / 100,
      paperId: paper.id,
    }));

  const message: ChatMessage = {
    id: uid('msg'),
    role: 'assistant',
    content: match?.content ?? CHAT_FALLBACK,
    createdAt: new Date().toISOString(),
    sources,
  };

  const thread = store.chats.get(sessionId) ?? [...CHAT_SEED];
  store.chats.set(sessionId, [
    ...thread,
    {
      id: uid('msg'),
      role: 'user',
      content: question,
      createdAt: new Date().toISOString(),
    },
    message,
  ]);

  return message;
}

/* -------------------------------------------------------------------------- */
/* Platform                                                                   */
/* -------------------------------------------------------------------------- */

export async function getNotifications(): Promise<AppNotification[]> {
  await latency(90, 240);
  return store.notifications.map((item) => ({ ...item }));
}

export async function markNotificationsRead(): Promise<AppNotification[]> {
  await latency(60, 160);
  store.notifications = store.notifications.map((item) => ({ ...item, read: true }));
  return store.notifications.map((item) => ({ ...item }));
}

export async function getWorkspaces(): Promise<Workspace[]> {
  await latency(60, 160);
  return WORKSPACES;
}

export async function getSettings(): Promise<UserSettings> {
  await latency();
  return structuredClone(store.settings);
}

export async function updateSettings(patch: Partial<UserSettings>): Promise<UserSettings> {
  await latency(260, 640);
  store.settings = { ...store.settings, ...patch };
  return structuredClone(store.settings);
}

export async function saveApiKey(
  provider: UserSettings['apiKeys'][number]['provider'],
  key: string,
): Promise<UserSettings> {
  await latency(420, 900);
  store.settings = {
    ...store.settings,
    apiKeys: store.settings.apiKeys.map((entry) =>
      entry.provider === provider
        ? {
            ...entry,
            maskedKey: key ? `${key.slice(0, 3)}${'•'.repeat(18)}${key.slice(-4)}` : null,
            state: key ? 'connected' : 'not_configured',
            lastCheckedAt: new Date().toISOString(),
            note: key ? 'Verified just now.' : entry.note,
          }
        : entry,
    ),
  };
  return structuredClone(store.settings);
}
