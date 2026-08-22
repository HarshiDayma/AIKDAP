import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Sparkles } from 'lucide-react';
import { authService } from '@/services/auth';
import type { RegisterData } from '@/services/auth';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input';
import { APP_NAME } from '@/lib/constants';

export default function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState<RegisterData>({
    email: '',
    username: '',
    password: '',
    full_name: '',
    bio: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await authService.register(formData);
      localStorage.setItem('access_token', 'mock_access_token_demo');
      localStorage.setItem('refresh_token', 'mock_refresh_token_demo');
      navigate('/');
    } catch (err) {
      const detail =
        typeof err === 'object' && err && 'response' in err
          ? ((err as { response?: { data?: { detail?: string } } }).response?.data?.detail ?? '')
          : '';
      setError(detail || 'Registration failed. Try a different email or username.');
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
          <h1 className="text-2xl font-semibold tracking-tight text-fg">Create your {APP_NAME} account</h1>
          <p className="mt-1.5 text-sm text-fg-secondary">
            Multi-agent research, paper comparison and synopsis generation.
          </p>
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
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={formData.email}
                onChange={(event) => setFormData({ ...formData, email: event.target.value })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  required
                  minLength={3}
                  autoComplete="username"
                  value={formData.username}
                  onChange={(event) => setFormData({ ...formData, username: event.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="full_name">Full name</Label>
                <Input
                  id="full_name"
                  autoComplete="name"
                  value={formData.full_name}
                  onChange={(event) => setFormData({ ...formData, full_name: event.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={formData.password}
                onChange={(event) => setFormData({ ...formData, password: event.target.value })}
              />
              <FieldHint>At least 8 characters.</FieldHint>
            </div>

            <div>
              <Label htmlFor="bio">Research focus (optional)</Label>
              <Textarea
                id="bio"
                rows={3}
                placeholder="What do you research? This helps tune default domains."
                value={formData.bio}
                onChange={(event) => setFormData({ ...formData, bio: event.target.value })}
              />
            </div>

            <Button type="submit" variant="primary" size="lg" className="w-full" loading={loading}>
              Create account
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Button>
          </form>
        </Card>

        <p className="mt-5 text-center text-sm text-fg-secondary">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
