import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, FileText, MessageSquare, Send, Sparkles, User, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAskRag, useChat } from '@/hooks/useResearch';
import { cn, formatTime, uid } from '@/lib/utils';
import type { ChatMessage } from '@/types';

const SUGGESTIONS = [
  'What chunking strategy do these papers support?',
  'How should I evaluate this pipeline?',
  'Which research gaps are worth owning?',
  'Where does the token cost concentrate?',
];

interface RagChatProps {
  sessionId: string;
  open: boolean;
  onClose: () => void;
  paperCount: number;
}

/** Collapsible assistant grounded in this run's retrieved papers. */
export function RagChat({ sessionId, open, onClose, paperCount }: RagChatProps) {
  const { data: seed } = useChat(sessionId);
  const ask = useAskRag(sessionId);
  const [appended, setAppended] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // The persisted thread is the source of truth; local turns append to it.
  const messages = useMemo(() => [...(seed ?? []), ...appended], [seed, appended]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
  }, [messages, ask.isPending]);

  const send = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || ask.isPending) return;

    setAppended((current) => [
      ...current,
      { id: uid('msg'), role: 'user', content: trimmed, createdAt: new Date().toISOString() },
    ]);
    setDraft('');

    try {
      const answer = await ask.mutateAsync(trimmed);
      setAppended((current) => [...current, answer]);
    } catch {
      setAppended((current) => [
        ...current,
        {
          id: uid('msg'),
          role: 'assistant',
          content:
            'I could not reach the retrieval service. Check the vector store connection in Settings and try again.',
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.aside
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 380, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="glass sticky top-0 hidden h-[calc(100dvh-4rem)] shrink-0 overflow-hidden rounded-l-2xl border-l border-line xl:block"
          aria-label="Research assistant"
        >
          <div className="flex h-full w-[380px] flex-col">
            {/* Header */}
            <div className="flex items-center gap-2.5 border-b border-line px-4 py-3.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand">
                <MessageSquare className="h-4 w-4" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-fg">Research assistant</p>
                <p className="text-[11px] text-fg-muted">Grounded in {paperCount} indexed papers</p>
              </div>
              <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close assistant">
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Thread */}
            <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
              {messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}

              {ask.isPending ? (
                <div className="flex gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
                    <Bot className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <div className="flex items-center gap-1.5 rounded-xl rounded-tl-sm border border-line bg-surface-2/70 px-3 py-2.5">
                    {[0, 1, 2].map((dot) => (
                      <motion.span
                        key={dot}
                        className="h-1.5 w-1.5 rounded-full bg-fg-muted"
                        animate={{ opacity: [0.3, 1, 0.3] }}
                        transition={{ duration: 1.1, repeat: Infinity, delay: dot * 0.18 }}
                      />
                    ))}
                    <span className="ml-1 text-[11px] text-fg-muted">searching the index…</span>
                  </div>
                </div>
              ) : null}

              {messages.length <= 1 && !ask.isPending ? (
                <div className="space-y-2 pt-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                    <Sparkles className="h-3 w-3" aria-hidden />
                    Try asking
                  </p>
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void send(suggestion)}
                      className="w-full rounded-lg border border-line bg-surface-2/50 px-3 py-2 text-left text-[12.5px] text-fg-secondary transition-colors hover:border-line-strong hover:bg-surface-2 hover:text-fg"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Composer */}
            <form onSubmit={onSubmit} className="border-t border-line p-3">
              <div className="relative">
                <textarea
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      void send(draft);
                    }
                  }}
                  rows={2}
                  placeholder="Ask about the retrieved papers…"
                  aria-label="Ask the research assistant"
                  className="w-full resize-none rounded-xl border border-line bg-surface-2/70 py-2.5 pl-3 pr-11 text-[13px] text-fg placeholder:text-fg-muted focus:border-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="icon-sm"
                  className="absolute bottom-2.5 right-2"
                  disabled={!draft.trim() || ask.isPending}
                  aria-label="Send question"
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="mt-1.5 text-[10.5px] text-fg-muted">
                Answers come only from this run's indexed sources.
              </p>
            </form>
          </div>
        </motion.aside>
      ) : null}
    </AnimatePresence>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === 'user';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24 }}
      className={cn('flex gap-2.5', isUser && 'flex-row-reverse')}
    >
      <span
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
          isUser ? 'bg-surface-3 text-fg-secondary' : 'bg-brand-soft text-brand',
        )}
        aria-hidden
      >
        {isUser ? <User className="h-3.5 w-3.5" /> : <Bot className="h-3.5 w-3.5" />}
      </span>

      <div className={cn('min-w-0 max-w-[85%]', isUser && 'text-right')}>
        <div
          className={cn(
            'rounded-xl border px-3 py-2.5 text-left text-[13px] leading-relaxed',
            isUser
              ? 'rounded-tr-sm border-transparent bg-brand text-white'
              : 'rounded-tl-sm border-line bg-surface-2/70 text-fg-secondary',
          )}
        >
          {message.content}
        </div>

        {message.sources?.length ? (
          <div className="mt-2 space-y-1.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
              Sources
            </p>
            {message.sources.map((source) => (
              <div
                key={source.id}
                className="rounded-lg border border-line bg-surface-2/40 p-2 text-left"
              >
                <p className="flex items-start gap-1.5 text-[11.5px] font-medium text-fg">
                  <FileText className="mt-0.5 h-3 w-3 shrink-0 text-fg-muted" aria-hidden />
                  <span className="line-clamp-2">{source.title}</span>
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-fg-muted">
                  {source.snippet}
                </p>
                <Badge variant="outline" className="mt-1.5">
                  {(source.score * 100).toFixed(0)}% match
                </Badge>
              </div>
            ))}
          </div>
        ) : null}

        <p className="mt-1 text-[10px] text-fg-muted">{formatTime(message.createdAt)}</p>
      </div>
    </motion.div>
  );
}
