import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand">
        <Compass className="h-6 w-6" aria-hidden />
      </span>
      <p className="text-[13px] font-semibold uppercase tracking-wider text-fg-muted">Error 404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-fg">Page not found</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-fg-secondary">
        That route doesn't exist in this workspace. It may have been renamed, or the research
        session was deleted.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link to="/">
          <Button variant="primary">
            <Home className="h-4 w-4" aria-hidden />
            Back to dashboard
          </Button>
        </Link>
        <Link to="/library">
          <Button variant="secondary">Open library</Button>
        </Link>
      </div>
    </div>
  );
}
