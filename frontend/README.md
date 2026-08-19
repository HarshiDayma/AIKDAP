# AIKDAP Frontend

The commercial workspace UI for **AIKDAP** — AI Knowledge Discovery & Analytics Platform.
Multi-agent deep research, paper comparison, dataset discovery, tech-stack analysis and
synopsis generation.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | React 19 + TypeScript (strict) |
| Build | Vite 8 |
| Styling | Tailwind CSS v4 (CSS-first tokens, class-based dark mode) |
| Data | TanStack Query v5 + Axios |
| Routing | React Router v7 (route-level code splitting) |
| Animation | Framer Motion |
| Icons | Lucide |
| Validation | Zod |

No component library is pulled in — the primitives in `src/components/ui` are
hand-built against the design tokens, which keeps the bundle small and the
styling consistent.

## Getting started

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check (tsc -b) + production bundle
npm run lint     # eslint, zero-warning policy
npm run preview  # serve the production build
```

### Mock mode

`VITE_USE_MOCK_API` defaults to **on**, so a fresh checkout renders the entire
product — dashboard, live agent runs, workspace, library, analytics, settings —
with no backend running. Point it at the real API when the FastAPI service is up:

```bash
VITE_API_BASE_URL=http://localhost:8000
VITE_USE_MOCK_API=false
```

Every mock endpoint in `src/services/mock` mirrors the shape the backend will
return, so switching modes changes nothing above the service layer.

## Structure

```
src/
├─ components/
│  ├─ ui/          Design-system primitives (Button, Card, Tabs, Dialog, Toast…)
│  ├─ layout/      AppShell, Sidebar, Header, ⌘K palette, page chrome
│  ├─ charts/      Dependency-free SVG charts (Sparkline, ColumnChart, BarRow)
│  ├─ dashboard/   KPI tiles, quick-start bar, activity feed, health widget
│  ├─ research/    Agent graph & console, synopsis, paper matrix, RAG chat, export
│  └─ shared/      Cross-cutting status badges
├─ context/        Theme, layout and toast providers (context object split from provider)
├─ hooks/          React Query hooks, agent stream subscription, element measurement
├─ lib/            Constants and formatting utilities
├─ pages/          Dashboard, NewResearch, Workspace, Library, Analytics, Settings, auth
├─ services/       Axios client, API facade, mock API + run simulator
└─ types/          The domain model shared by UI and backend
```

## Routes

| Path | Page |
| --- | --- |
| `/` | Dashboard — KPIs, quick start, live runs, activity, system health |
| `/research/new` | Three-step wizard, then the live multi-agent execution view |
| `/research/:id` | Workspace — synopsis, paper matrix, stack & datasets, roadmap, RAG chat |
| `/library` | Searchable, filterable research library |
| `/analytics` | Throughput, domain mix, agent reliability |
| `/settings` | Profile, API keys, vector store, export preferences, notifications |
| `/welcome`, `/login`, `/register` | Marketing and auth |

## Design system

Tokens live in `src/index.css` as CSS custom properties and are exposed to
Tailwind via `@theme inline`, so utilities like `bg-surface-2` or `text-fg-muted`
resolve per theme. Dark is the primary theme; light is a separately chosen
palette rather than an inversion. The toggle writes `.dark` on `<html>`, and a
pre-paint script in `index.html` applies the stored choice with no flash.

Chart colours are a fixed, never-cycled categorical order (`--series-1…5`),
validated for lightness band, chroma, colour-vision-deficiency separation and
contrast against both the dark (`#0B0F17`) and light surfaces. Status colours
(`--good`, `--warning`, `--serious`, `--critical`) are reserved for state and
always ship with an icon and a label, never colour alone.

## Live agent streaming

`useAgentStream` subscribes to a run and keeps a rolling event log. In mock mode
the run simulator in `src/services/mock/simulator.ts` drives it; against the real
backend the same hook consumes server-sent events from
`/api/research-sessions/:id/stream`. The event shape (`AgentStreamEvent`) is the
wire format either way.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘K` / `Ctrl+K` | Global search and command palette |
| `⌘\` / `Ctrl+\` | Collapse or expand the sidebar |
| `←` / `→` | Move between tabs when a tab is focused |
| `Esc` | Close dialogs, palette and menus |
