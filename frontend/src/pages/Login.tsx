import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Lock, Mail, Sparkles } from 'lucide-react';
import { authService } from '@/services/auth';
import type { LoginCredentials } from '@/services/auth';
import { USE_MOCK_API } from '@/services/api';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { APP_NAME, APP_TAGLINE } from '@/lib/constants';

export default function Login() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<LoginCredentials>({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await authService.login(formData);
      localStorage.setItem('access_token', response.access_token);
      localStorage.setItem('refresh_token', response.refresh_token);
      navigate('/');
    } catch (err) {
      const detail =
        typeof err === 'object' && err && 'response' in err
          ? ((err as { response?: { data?: { detail?: string } } }).response?.data?.detail ?? '')
          : '';
      setError(detail || 'Sign in failed. Check your credentials and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-7 text-center">
          <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--brand),var(--accent))] shadow-[0_10px_30px_-10px_var(--brand)]">
            <Sparkles className="h-5 w-5 text-white" aria-hidden />
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Sign in to {APP_NAME}</h1>
          <p className="mt-1.5 text-sm text-fg-secondary">{APP_TAGLINE}</p>
        </div>

        <Card className="p-6">
          {error ? (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-[color-mix(in_oklab,var(--critical)_40%,transparent)] bg-[color-mix(in_oklab,var(--critical)_10%,transparent)] p-3 text-[13px] text-critical"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="username">Email or username</Label>
              <Input
                id="username"
                autoComplete="username"
                required
                leadingIcon={<Mail className="h-4 w-4" />}
                value={formData.username}
                onChange={(event) => setFormData({ ...formData, username: event.target.value })}
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between">
                <Label htmlFor="password">Password</Label>
                <span className="mb-1.5 text-xs text-fg-muted">Forgot?</span>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                leadingIcon={<Lock className="h-4 w-4" />}
                value={formData.password}
                onChange={(event) => setFormData({ ...formData, password: event.target.value })}
              />
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
              Sign in
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </form>

          {USE_MOCK_API ? (
            <div className="mt-4 rounded-lg border border-line bg-surface-2/50 p-3">
              <p className="text-xs leading-relaxed text-fg-secondary">
                Running on demo data — no backend required.{' '}
                <Link to="/" className="font-medium text-brand hover:underline">
                  Skip straight to the workspace
                </Link>
                .
              </p>
            </div>
          ) : null}
        </Card>

        <p className="mt-5 text-center text-sm text-fg-secondary">
          Don't have an account?{' '}
          <Link to="/register" className="font-medium text-brand hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
