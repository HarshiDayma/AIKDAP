/**
 * Live multi-agent run simulator.
 *
 * Drives the execution visualiser without a backend: agents start, progress in
 * parallel, emit log lines and hand off to synthesis exactly the way the
 * LangGraph orchestration will. Swapping in a real SSE/WebSocket stream means
 * replacing `subscribeToRun` — the event shape is already the wire format.
 */
import { AGENT_META, AGENT_ORDER } from '@/lib/constants';
import { clamp, uid } from '@/lib/utils';
import type {
  AgentKey,
  AgentLogEntry,
  AgentStatus,
  AgentStreamEvent,
  LogLevel,
  ResearchStatus,
} from '@/types';

type Listener = (event: AgentStreamEvent) => void;

interface Run {
  sessionId: string;
  agents: Map<AgentKey, AgentStatus>;
  status: ResearchStatus;
  listeners: Set<Listener>;
  timer: number | null;
  /** Per-agent progress rate (% per tick) so branches finish at different times. */
  rates: Record<AgentKey, number>;
}

const TICK_MS = 700;
const runs = new Map<string, Run>();

/** Flavour text per agent, cycled as progress advances. */
const CHATTER: Record<AgentKey, string[]> = {
  orchestrator: [
    'Parsing objective and expanding it into sub-queries',
    'Selecting agent set for the requested depth',
    'Allocating token budget across 5 agents',
    'Dispatching parallel branches',
  ],
  paper_search: [
    'Querying arXiv for the expanded query set',
    'Fetching Semantic Scholar citation graph',
    'Deduplicating by DOI and title similarity',
    'Scoring relevance against the objective',
    'Extracting key findings and methodologies',
  ],
  internet_research: [
    'Resolving authoritative sources for the domain',
    'Crawling engineering blogs and vendor documentation',
    'Stripping boilerplate and extracting main content',
    'Cross-checking claims against retrieved papers',
  ],
  dataset: [
    'Searching HuggingFace Hub and Papers with Code',
    'Matching modality and licence constraints',
    'Estimating corpus size and download cost',
    'Scoring compatibility with the objective',
  ],
  tech_stack: [
    'Enumerating candidate frameworks and models',
    'Checking maintenance signals and release cadence',
    'Scoring compatibility against the existing stack',
    'Ranking alternatives per category',
  ],
  synthesis: [
    'Building the shared context window',
    'Clustering findings into research threads',
    'Identifying gaps and contradictions',
    'Drafting the synopsis with inline citations',
    'Verifying every citation against the index',
  ],
};

const ITEM_TARGETS: Record<AgentKey, number> = {
  orchestrator: 5,
  paper_search: 34,
  internet_research: 21,
  dataset: 8,
  tech_stack: 11,
  synthesis: 1,
};

function log(level: LogLevel, message: string): AgentLogEntry {
  return { id: uid('log'), timestamp: new Date().toISOString(), level, message };
}

function freshAgents(): Map<AgentKey, AgentStatus> {
  const map = new Map<AgentKey, AgentStatus>();
  for (const key of AGENT_ORDER) {
    map.set(key, {
      key,
      name: AGENT_META[key].name,
      role: AGENT_META[key].role,
      state: key === 'orchestrator' ? 'running' : 'queued',
      progress: 0,
      message: key === 'orchestrator' ? CHATTER.orchestrator[0] : 'Waiting for orchestrator',
      itemsFound: 0,
      tokensUsed: 0,
      startedAt: key === 'orchestrator' ? new Date().toISOString() : null,
      completedAt: null,
      dependsOn:
        key === 'orchestrator'
          ? []
          : key === 'synthesis'
            ? ['paper_search', 'internet_research', 'dataset', 'tech_stack']
            : ['orchestrator'],
      logs: key === 'orchestrator' ? [log('info', 'Run started — planning execution')] : [],
    });
  }
  return map;
}

function snapshot(run: Run, latest: AgentLogEntry | null): AgentStreamEvent {
  const agents = AGENT_ORDER.map((key) => {
    const agent = run.agents.get(key)!;
    return { ...agent, logs: [...agent.logs] };
  });
  const overall = Math.round(
    agents.reduce((sum, agent) => sum + agent.progress, 0) / agents.length,
  );
  return {
    sessionId: run.sessionId,
    timestamp: new Date().toISOString(),
    agents,
    overallProgress: overall,
    status: run.status,
    log: latest,
  };
}

function emit(run: Run, latest: AgentLogEntry | null) {
  const event = snapshot(run, latest);
  run.listeners.forEach((listener) => listener(event));
}

function advance(agent: AgentStatus, rate: number): AgentLogEntry | null {
  const previous = agent.progress;
  agent.progress = clamp(previous + rate, 0, 100);
  agent.tokensUsed += Math.round(rate * (140 + Math.random() * 260));
  agent.itemsFound = Math.round((ITEM_TARGETS[agent.key] * agent.progress) / 100);

  const lines = CHATTER[agent.key];
  const stepBefore = Math.floor((previous / 100) * lines.length);
  const stepAfter = Math.min(Math.floor((agent.progress / 100) * lines.length), lines.length - 1);

  if (stepAfter !== stepBefore || previous === 0) {
    agent.message = lines[stepAfter];
    const entry = log('info', `${agent.name}: ${lines[stepAfter]}`);
    agent.logs = [...agent.logs, entry];
    return entry;
  }
  return null;
}

function tick(run: Run) {
  let latest: AgentLogEntry | null = null;

  const orchestrator = run.agents.get('orchestrator')!;
  const parallel: AgentKey[] = ['paper_search', 'internet_research', 'dataset', 'tech_stack'];
  const synthesis = run.agents.get('synthesis')!;

  if (orchestrator.state === 'running') {
    latest = advance(orchestrator, run.rates.orchestrator) ?? latest;
    if (orchestrator.progress >= 100) {
      orchestrator.state = 'completed';
      orchestrator.completedAt = new Date().toISOString();
      orchestrator.message = 'Plan dispatched to 4 parallel agents';
      latest = log('success', 'Orchestrator: run plan dispatched to 4 parallel agents');
      orchestrator.logs = [...orchestrator.logs, latest];
      for (const key of parallel) {
        const agent = run.agents.get(key)!;
        agent.state = 'running';
        agent.startedAt = new Date().toISOString();
        agent.message = CHATTER[key][0];
      }
    }
    emit(run, latest);
    return;
  }

  for (const key of parallel) {
    const agent = run.agents.get(key)!;
    if (agent.state !== 'running') continue;
    const entry = advance(agent, run.rates[key]);
    if (entry) latest = entry;
    if (agent.progress >= 100) {
      agent.state = 'completed';
      agent.completedAt = new Date().toISOString();
      agent.message = `${agent.itemsFound} results kept after filtering`;
      latest = log('success', `${agent.name}: ${agent.itemsFound} results kept after filtering`);
      agent.logs = [...agent.logs, latest];
    }
  }

  const parallelDone = parallel.every((key) => run.agents.get(key)!.state === 'completed');

  if (parallelDone && synthesis.state === 'queued') {
    synthesis.state = 'running';
    synthesis.startedAt = new Date().toISOString();
    synthesis.message = CHATTER.synthesis[0];
    latest = log('info', 'Synthesis Agent: all upstream branches joined');
    synthesis.logs = [...synthesis.logs, latest];
  } else if (synthesis.state === 'running') {
    const entry = advance(synthesis, run.rates.synthesis);
    if (entry) latest = entry;
    if (synthesis.progress >= 100) {
      synthesis.state = 'completed';
      synthesis.completedAt = new Date().toISOString();
      synthesis.message = 'Synopsis, gap analysis and roadmap generated';
      synthesis.itemsFound = 1;
      latest = log('success', 'Run complete — synopsis ready');
      synthesis.logs = [...synthesis.logs, latest];
      run.status = 'completed';
    }
  }

  emit(run, latest);

  if (run.status === 'completed') stopTimer(run);
}

function stopTimer(run: Run) {
  if (run.timer !== null) {
    window.clearInterval(run.timer);
    run.timer = null;
  }
}

function randomRate(base: number) {
  return base * (0.75 + Math.random() * 0.6);
}

/** Creates (or restarts) a simulated run for a session. */
export function startRun(sessionId: string, speed = 1): void {
  const existing = runs.get(sessionId);
  if (existing) stopTimer(existing);

  const run: Run = {
    sessionId,
    agents: freshAgents(),
    status: 'in_progress',
    listeners: existing?.listeners ?? new Set(),
    timer: null,
    rates: {
      orchestrator: randomRate(26) * speed,
      paper_search: randomRate(7) * speed,
      internet_research: randomRate(6) * speed,
      dataset: randomRate(11) * speed,
      tech_stack: randomRate(9) * speed,
      synthesis: randomRate(10) * speed,
    },
  };
  runs.set(sessionId, run);
  run.timer = window.setInterval(() => tick(run), TICK_MS);
  emit(run, log('info', 'Run queued — allocating agents'));
}

export function hasRun(sessionId: string): boolean {
  return runs.has(sessionId);
}

export function getRunSnapshot(sessionId: string): AgentStreamEvent | null {
  const run = runs.get(sessionId);
  return run ? snapshot(run, null) : null;
}

/** Subscribe to a run's event stream. Returns an unsubscribe function. */
export function subscribeToRun(sessionId: string, listener: Listener): () => void {
  let run = runs.get(sessionId);
  if (!run) {
    startRun(sessionId);
    run = runs.get(sessionId)!;
  }
  run.listeners.add(listener);
  listener(snapshot(run, null));

  return () => {
    const current = runs.get(sessionId);
    if (!current) return;
    current.listeners.delete(listener);
  };
}

export function cancelRun(sessionId: string): void {
  const run = runs.get(sessionId);
  if (!run) return;
  stopTimer(run);
  run.status = 'failed';
  for (const agent of run.agents.values()) {
    if (agent.state === 'running' || agent.state === 'queued') {
      agent.state = 'idle';
      agent.message = 'Cancelled by user';
    }
  }
  emit(run, log('warn', 'Run cancelled by user'));
}

/** Seeds a run that is already in flight (used for the demo's live session). */
export function seedRunFromAgents(sessionId: string, agents: AgentStatus[]): void {
  if (runs.has(sessionId)) return;
  const map = new Map<AgentKey, AgentStatus>();
  agents.forEach((agent) => map.set(agent.key, { ...agent, logs: [...agent.logs] }));
  const run: Run = {
    sessionId,
    agents: map,
    status: 'in_progress',
    listeners: new Set(),
    timer: null,
    rates: {
      orchestrator: 30,
      paper_search: randomRate(4),
      internet_research: randomRate(3.4),
      dataset: randomRate(6),
      tech_stack: randomRate(4.6),
      synthesis: randomRate(7),
    },
  };
  runs.set(sessionId, run);
  run.timer = window.setInterval(() => tick(run), TICK_MS);
}
