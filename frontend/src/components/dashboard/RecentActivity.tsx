import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowUpRight, FileText } from 'lucide-react';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Progress } from '@/components/ui/progress';
import { DEPTH_LABELS, DOMAIN_LABELS } from '@/lib/constants';
import { formatNumber, formatRelativeTime } from '@/lib/utils';
import type { ActivityItem } from '@/types';

export function RecentActivity({
  items,
  loading,
}: {
  items: ActivityItem[];
  loading?: boolean;
}) {
  return (
    <Card className="flex h-full flex-col">
      <CardHeader>
        <div>
          <CardTitle>Recent research activity</CardTitle>
          <p className="mt-1 text-xs text-fg-muted">Latest runs across this workspace</p>
        </div>
        <Link
          to="/library"
          className="inline-flex items-center gap-1 text-[13px] font-medium text-brand hover:underline"
        >
          View library
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </CardHeader>

      <div className="flex-1 px-2 pb-2">
        {loading ? (
          <div className="space-y-2 p-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            className="m-3"
            icon={<FileText className="h-5 w-5" />}
            title="No research yet"
            description="Start your first run to see activity here."
          />
        ) : (
          <ul className="space-y-1">
            {items.map((item, index) => (
              <motion.li
                key={item.id}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.04, duration: 0.3 }}
              >
                <Link
                  to={`/research/${item.sessionId}`}
                  className="group flex items-start gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-surface-2"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-3 text-fg-muted transition-colors group-hover:bg-brand-soft group-hover:text-brand">
                    <FileText className="h-4 w-4" aria-hidden />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-3">
                      <span className="truncate text-[13.5px] font-medium text-fg">
                        {item.title}
                      </span>
                      <StatusBadge status={item.status} />
                    </span>

                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11.5px] text-fg-muted">
                      <span>{DOMAIN_LABELS[item.domain]}</span>
                      <span aria-hidden>·</span>
                      <span>{DEPTH_LABELS[item.depth]}</span>
                      <span aria-hidden>·</span>
                      <span className="tabular">{formatNumber(item.papers)} papers</span>
                      <span aria-hidden>·</span>
                      <span>{formatRelativeTime(item.updatedAt)}</span>
                    </span>

                    {item.status === 'in_progress' ? (
                      <Progress value={item.progress} className="mt-2" />
                    ) : null}
                  </span>
                </Link>
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
