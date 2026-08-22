/**
 * AIKDAP domain model.
 *
 * These interfaces are the contract between the UI and the FastAPI backend.
 * The mock service in `src/services/mock` produces the exact same shapes, so
 * flipping `VITE_USE_MOCK_API` off changes nothing for the components.
 */

/* -------------------------------------------------------------------------- */
/* Research sessions                                                          */
/* -------------------------------------------------------------------------- */

export type ResearchStatus =
  | 'queued'
  | 'in_progress'
  | 'completed'
  | 'failed'
  | 'archived';

export type ResearchDepth = 'quick' | 'standard' | 'deep_dive';

export type ResearchDomain =
  | 'machine_learning'
  | 'computer_vision'
  | 'nlp'
  | 'robotics'
  | 'systems'
  | 'security'
  | 'bioinformatics'
  | 'hci'
  | 'quantum'
  | 'other';

export interface ResearchFilters {
  yearFrom: number;
  yearTo: number;
  paperLimit: number;
  minCitations: number;
  includePreprints: boolean;
  includeDatasets: boolean;
  includeCodeOnly: boolean;
  sources: string[];
}

export type ModelProvider = 'openai' | 'gemini' | 'anthropic';

export interface ModelConfig {
  provider: ModelProvider;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface ModelOption {
  id: string;
  label: string;
  provider: ModelProvider;
  contextWindow: number;
  description: string;
  costPer1kTokens: number;
  recommended?: boolean;
}

export interface SessionMetrics {
  papersAnalyzed: number;
  datasetsFound: number;
  webSources: number;
  tokensUsed: number;
  durationSeconds: number;
  confidence: number;
}

export interface ResearchSession {
  id: string;
  title: string;
  objective: string;
  domain: ResearchDomain;
  status: ResearchStatus;
  depth: ResearchDepth;
  progress: number;
  tags: string[];
  starred: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  owner: string;
  model: ModelConfig;
  filters: ResearchFilters;
  agents: AgentStatus[];
  metrics: SessionMetrics;
}

/** Everything the workspace renders for a single session. */
export interface ResearchSessionDetail extends ResearchSession {
  synopsis: Synopsis | null;
  papers: Paper[];
  datasets: Dataset[];
  techStack: TechStackRecommendation[];
  roadmap: RoadmapPhase[];
}

export interface CreateResearchInput {
  title: string;
  objective: string;
  domain: ResearchDomain;
  depth: ResearchDepth;
  tags: string[];
  filters: ResearchFilters;
  model: ModelConfig;
}

/* -------------------------------------------------------------------------- */
/* Agents                                                                     */
/* -------------------------------------------------------------------------- */

export type AgentKey =
  | 'orchestrator'
  | 'paper_search'
  | 'internet_research'
  | 'dataset'
  | 'tech_stack'
  | 'synthesis';

export type AgentState = 'idle' | 'queued' | 'running' | 'completed' | 'failed';

export type LogLevel = 'info' | 'success' | 'warn' | 'error';

export interface AgentLogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
}

export interface AgentStatus {
  key: AgentKey;
  name: string;
  role: string;
  state: AgentState;
  progress: number;
  message: string;
  itemsFound: number;
  tokensUsed: number;
  startedAt: string | null;
  completedAt: string | null;
  /** Agent keys this one waits on — drives the workflow graph edges. */
  dependsOn: AgentKey[];
  logs: AgentLogEntry[];
}

/** A single tick of the live execution stream. */
export interface AgentStreamEvent {
  sessionId: string;
  timestamp: string;
  agents: AgentStatus[];
  overallProgress: number;
  status: ResearchStatus;
  log: AgentLogEntry | null;
}

/** Which superstep of the LangGraph run an agent belongs to. */
export type PipelineStage = 'planning' | 'parallel_research' | 'synthesis';

/**
 * Static capability metadata for one node in the research pipeline — sourced
 * from `GET /api/agents`, which reads the backend's own agent registry. Never
 * hand-authored on the frontend, so this can't describe an agent that isn't
 * actually implemented.
 */
export interface AgentCapability {
  key: AgentKey;
  name: string;
  role: string;
  description: string;
  icon: string;
  stage: PipelineStage;
  dependsOn: AgentKey[];
  /** The backend module(s) — e.g. `paper_agent`, or all three synthesis
   * modules for the shared `synthesis` node — that implement this stage. */
  backendModules: string[];
}

export interface AgentPipeline {
  agents: AgentCapability[];
  executionOrder: AgentKey[];
}

/* -------------------------------------------------------------------------- */
/* Papers, datasets, tech stack, roadmap                                      */
/* -------------------------------------------------------------------------- */

export interface Paper {
  id: string;
  title: string;
  authors: string[];
  year: number;
  venue: string;
  citations: number;
  relevance: number;
  abstract: string;
  keyFindings: string[];
  methodologies: string[];
  datasetsUsed: string[];
  limitations: string[];
  codeUrl: string | null;
  pdfUrl: string | null;
  doi: string | null;
  openAccess: boolean;
  tags: string[];
}

export type DatasetModality =
  | 'text'
  | 'image'
  | 'video'
  | 'audio'
  | 'tabular'
  | 'graph'
  | 'multimodal';

export interface Dataset {
  id: string;
  name: string;
  provider: string;
  description: string;
  modality: DatasetModality;
  samples: number;
  sizeLabel: string;
  license: string;
  formats: string[];
  url: string;
  downloadUrl: string | null;
  compatibility: number;
  lastUpdated: string;
  usedInPapers: number;
}

export type TechCategory =
  | 'framework'
  | 'model'
  | 'vector_db'
  | 'serving'
  | 'orchestration'
  | 'monitoring'
  | 'data';

export type Maturity = 'experimental' | 'emerging' | 'stable' | 'industry_standard';

export interface TechStackRecommendation {
  id: string;
  name: string;
  category: TechCategory;
  description: string;
  reason: string;
  compatibility: number;
  maturity: Maturity;
  language: string;
  license: string;
  stars: number;
  docsUrl: string;
  alternatives: string[];
}

export type RoadmapRisk = 'low' | 'medium' | 'high';

export interface RoadmapTask {
  id: string;
  title: string;
  done: boolean;
  owner: string;
  estimateHours: number;
}

export interface RoadmapPhase {
  id: string;
  order: number;
  title: string;
  summary: string;
  durationLabel: string;
  risk: RoadmapRisk;
  tasks: RoadmapTask[];
  deliverables: string[];
  stack: string[];
  dependsOn: string[];
}

/* -------------------------------------------------------------------------- */
/* Synopsis & citations                                                       */
/* -------------------------------------------------------------------------- */

export interface Citation {
  id: string;
  marker: string;
  paperId: string | null;
  title: string;
  authors: string;
  year: number;
  url: string | null;
}

export interface SynopsisSection {
  id: string;
  heading: string;
  level: 2 | 3;
  markdown: string;
}

export interface Synopsis {
  id: string;
  title: string;
  abstract: string;
  sections: SynopsisSection[];
  citations: Citation[];
  wordCount: number;
  readingMinutes: number;
  generatedAt: string;
  model: string;
}

export type ExportFormat = 'pdf' | 'docx' | 'markdown' | 'json' | 'bibtex';

export interface ExportJob {
  id: string;
  sessionId: string;
  format: ExportFormat;
  status: 'pending' | 'ready' | 'failed';
  url: string | null;
  createdAt: string;
}

/* -------------------------------------------------------------------------- */
/* RAG chat                                                                   */
/* -------------------------------------------------------------------------- */

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  pending?: boolean;
  sources?: ChatSource[];
}

export interface ChatSource {
  id: string;
  title: string;
  snippet: string;
  score: number;
  paperId: string | null;
}

/* -------------------------------------------------------------------------- */
/* Dashboard & platform                                                       */
/* -------------------------------------------------------------------------- */

export type TrendDirection = 'up' | 'down' | 'flat';

export interface KpiMetric {
  id: string;
  label: string;
  value: number;
  unit: string | null;
  deltaPct: number;
  direction: TrendDirection;
  /** Higher is better for this metric — decides the delta's status color. */
  upIsGood: boolean;
  comparisonLabel: string;
  spark: number[];
}

export interface ActivityItem {
  id: string;
  sessionId: string;
  title: string;
  domain: ResearchDomain;
  status: ResearchStatus;
  progress: number;
  updatedAt: string;
  papers: number;
  depth: ResearchDepth;
}

export type ServiceState = 'operational' | 'degraded' | 'down';

export interface ServiceHealth {
  id: string;
  name: string;
  state: ServiceState;
  latencyMs: number;
  uptimePct: number;
}

export interface AgentHealth {
  key: AgentKey;
  name: string;
  successRate: number;
  avgRuntimeSeconds: number;
  runsToday: number;
  queueDepth: number;
}

export interface SystemHealth {
  services: ServiceHealth[];
  agents: AgentHealth[];
  /** 24 hourly points of completed runs, oldest first. */
  throughput: { hour: string; runs: number }[];
  cpuPct: number;
  memoryPct: number;
  vectorIndexSize: number;
}

export interface DashboardOverview {
  kpis: KpiMetric[];
  activity: ActivityItem[];
  health: SystemHealth;
  credits: CreditBalance;
}

export interface CreditBalance {
  used: number;
  total: number;
  resetsAt: string;
  plan: string;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  level: LogLevel;
  read: boolean;
  createdAt: string;
  sessionId: string | null;
}

export interface Workspace {
  id: string;
  name: string;
  plan: string;
  members: number;
}

/* -------------------------------------------------------------------------- */
/* Settings                                                                   */
/* -------------------------------------------------------------------------- */

export type ApiKeyProvider = 'openai' | 'gemini' | 'anthropic' | 'serpapi' | 'semantic_scholar';

export type ConnectionState = 'connected' | 'not_configured' | 'error';

export interface ApiKeyEntry {
  provider: ApiKeyProvider;
  label: string;
  maskedKey: string | null;
  state: ConnectionState;
  lastCheckedAt: string | null;
  note: string;
}

export type VectorStoreKind = 'faiss' | 'qdrant';

export interface VectorStoreStatus {
  kind: VectorStoreKind;
  state: ConnectionState;
  collection: string;
  vectors: number;
  dimensions: number;
  endpoint: string;
}

export interface ExportPreferences {
  defaultFormat: ExportFormat;
  citationStyle: 'apa' | 'ieee' | 'mla' | 'chicago';
  includeAbstracts: boolean;
  includeCharts: boolean;
  includeRawCitations: boolean;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: string;
  organization: string;
  avatarUrl: string | null;
  initials: string;
}

export interface UserSettings {
  profile: UserProfile;
  apiKeys: ApiKeyEntry[];
  vectorStore: VectorStoreStatus;
  exportPreferences: ExportPreferences;
  defaultModel: ModelConfig;
  notifications: {
    emailOnCompletion: boolean;
    weeklyDigest: boolean;
    agentFailures: boolean;
  };
}

/* -------------------------------------------------------------------------- */
/* Library                                                                    */
/* -------------------------------------------------------------------------- */

export interface LibraryQuery {
  search?: string;
  domain?: ResearchDomain | 'all';
  status?: ResearchStatus | 'all';
  tag?: string;
  sort?: 'recent' | 'oldest' | 'title' | 'papers';
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
