import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Boxes,
  Database,
  FileText,
  Globe,
  MessagesSquare,
  Route,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { APP_NAME, APP_TAGLINE } from '@/lib/constants';

const AGENTS = [
  { icon: Search, name: 'Paper Search', copy: 'arXiv, Semantic Scholar and OpenAlex retrieval with relevance scoring.' },
  { icon: Globe, name: 'Internet Research', copy: 'Engineering blogs, vendor docs and industry sources, de-duplicated.' },
  { icon: Database, name: 'Dataset Discovery', copy: 'Benchmarks and corpora matched to your objective and licence needs.' },
  { icon: Zap, name: 'Tech Stack', copy: 'Frameworks, models and infrastructure scored for compatibility.' },
];

const FEATURES = [
  { icon: FileText, title: 'Citation-faithful synopses', copy: 'Executive summaries with inline citations verified against the retrieved spans — exportable to PDF, DOCX or Markdown.' },
  { icon: BarChart3, title: 'Paper comparison matrix', copy: 'Findings, methodologies, datasets and code links side by side, sortable and filterable.' },
  { icon: Boxes, title: 'Stack & dataset recommendations', copy: 'Compatibility-scored components with the reasoning behind each pick.' },
  { icon: Route, title: 'Implementation roadmap', copy: 'Phase-by-phase plan with tasks, deliverables, risk and effort estimates.' },
  { icon: MessagesSquare, title: 'RAG assistant', copy: 'Ask follow-up questions grounded in the papers this run actually retrieved.' },
  { icon: Sparkles, title: 'Live agent visualiser', copy: 'Watch the orchestrator fan out to parallel agents and rejoin at synthesis.' },
];

export default function Landing() {
  return (
    <div className="min-h-dvh">
      {/* Nav */}
      <header className="glass sticky top-0 z-40 border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 lg:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[linear-gradient(135deg,var(--brand),var(--accent))]">
              <Sparkles className="h-4 w-4 text-white" aria-hidden />
            </span>
            <span className="text-[15px] font-semibold tracking-tight text-fg">{APP_NAME}</span>
          </Link>
          <nav className="flex items-center gap-2">
            <Link to="/login">
              <Button variant="ghost" size="sm">
                Sign in
              </Button>
            </Link>
            <Link to="/">
              <Button variant="primary" size="sm">
                Open workspace
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center lg:px-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <Badge variant="brand" size="md" icon={<Sparkles className="h-3 w-3" />}>
            Multi-agent research, end to end
          </Badge>

          <h1 className="mx-auto mt-6 max-w-3xl text-[42px] font-semibold leading-[1.1] tracking-tight text-fg sm:text-[56px]">
            From a research question to an{' '}
            <span className="text-gradient">implementation plan</span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed text-fg-secondary">
            {APP_TAGLINE}. Parallel agents sweep the literature, the web, dataset hubs and the tool
            landscape — then synthesise a cited synopsis, a comparison matrix and a phased roadmap.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/research/new">
              <Button variant="primary" size="lg">
                Start a research run
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            </Link>
            <Link to="/">
              <Button variant="secondary" size="lg">
                Explore the demo workspace
              </Button>
            </Link>
          </div>
        </motion.div>
      </section>

      {/* Agents */}
      <section className="mx-auto max-w-6xl px-4 pb-16 lg:px-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {AGENTS.map((agent, index) => {
            const Icon = agent.icon;
            return (
              <motion.div
                key={agent.name}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.07 }}
              >
                <Card className="h-full p-5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    <Icon className="h-4.5 w-4.5" aria-hidden />
                  </span>
                  <h3 className="mt-3.5 text-[15px] font-semibold text-fg">{agent.name}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-fg-secondary">
                    {agent.copy}
                  </p>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-4 pb-20 lg:px-6">
        <h2 className="mb-8 text-center text-[28px] font-semibold tracking-tight text-fg">
          Everything a research run should produce
        </h2>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {FEATURES.map((feature, index) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.4, delay: (index % 3) * 0.07 }}
              >
                <Card interactive className="h-full p-5">
                  <Icon className="h-5 w-5 text-accent" aria-hidden />
                  <h3 className="mt-3.5 text-[15px] font-semibold text-fg">{feature.title}</h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-fg-secondary">
                    {feature.copy}
                  </p>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-line py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 text-[13px] text-fg-muted lg:px-6">
          <span>
            {APP_NAME} — {APP_TAGLINE}
          </span>
          <span>Built with FastAPI, LangGraph, Qdrant and React.</span>
        </div>
      </footer>
    </div>
  );
}
