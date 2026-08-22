import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, Wand2 } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const SUGGESTIONS = [
  'Compare vector databases for a 10M-document RAG index',
  'State of the art in protein–ligand binding affinity prediction',
  'Which speech models work with under 10 hours of labelled audio?',
  'Evaluate agentic browser automation frameworks for production use',
];

/** Prompt bar that seeds the wizard's objective and jumps straight into step 1. */
export function QuickStart() {
  const [prompt, setPrompt] = useState('');
  const navigate = useNavigate();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const objective = prompt.trim();
    if (!objective) {
      navigate('/research/new');
      return;
    }
    navigate('/research/new', { state: { objective } });
  };

  return (
    <Card className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(40rem 20rem at 8% -40%, var(--brand-soft), transparent 70%), radial-gradient(30rem 16rem at 95% -20%, var(--accent-soft), transparent 70%)',
        }}
        aria-hidden
      />
      <div className="relative p-5 lg:p-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
            <Wand2 className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-fg">
              Start a research run
            </h2>
            <p className="text-xs text-fg-muted">
              Describe the question — the orchestrator plans the agents for you.
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Sparkles
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand"
              aria-hidden
            />
            <input
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="e.g. How do modern RAG systems handle multi-hop scientific questions?"
              aria-label="Research objective"
              className="h-12 w-full rounded-xl border border-line bg-surface-2/70 pl-10 pr-4 text-sm text-fg placeholder:text-fg-muted transition-colors focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            />
          </div>
          <Button type="submit" variant="primary" size="lg" className="h-12 shrink-0 px-5">
            Configure run
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Button>
        </form>

        <div className="mt-3.5 flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion, index) => (
            <motion.button
              key={suggestion}
              type="button"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 + index * 0.05 }}
              onClick={() => setPrompt(suggestion)}
              className="rounded-full border border-line bg-surface-2/50 px-3 py-1.5 text-xs text-fg-secondary transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg"
            >
              {suggestion}
            </motion.button>
          ))}
        </div>
      </div>
    </Card>
  );
}
