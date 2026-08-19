import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '@/context/ThemeProvider';
import { LayoutProvider } from '@/context/LayoutProvider';
import { ToastProvider } from '@/context/ToastProvider';
import { AppShell } from '@/components/layout/AppShell';
import { Skeleton } from '@/components/ui/skeleton';
import Dashboard from '@/pages/Dashboard';

// Route-level code splitting keeps the dashboard's first paint small.
const Agents = lazy(() => import('@/pages/Agents'));
const NewResearch = lazy(() => import('@/pages/NewResearch'));
const Workspace = lazy(() => import('@/pages/Workspace'));
const Library = lazy(() => import('@/pages/Library'));
const Analytics = lazy(() => import('@/pages/Analytics'));
const Settings = lazy(() => import('@/pages/Settings'));
const Landing = lazy(() => import('@/pages/Landing'));
const Login = lazy(() => import('@/pages/Login'));
const Register = lazy(() => import('@/pages/Register'));
const NotFound = lazy(() => import('@/pages/NotFound'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15_000,
    },
  },
});

function RouteFallback() {
  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-4 p-6">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-4 w-full max-w-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-96 w-full" />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <BrowserRouter>
            <LayoutProvider>
              <Suspense fallback={<RouteFallback />}>
                <Routes>
                  {/* Workspace shell */}
                  <Route element={<AppShell />}>
                    <Route index element={<Dashboard />} />
                    <Route path="agents" element={<Agents />} />
                    <Route path="research/new" element={<NewResearch />} />
                    <Route path="research/:id" element={<Workspace />} />
                    <Route path="library" element={<Library />} />
                    <Route path="analytics" element={<Analytics />} />
                    <Route path="settings" element={<Settings />} />
                  </Route>

                  {/* Standalone */}
                  <Route path="/welcome" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />

                  {/* Legacy paths from the pre-workspace build */}
                  <Route path="/dashboard" element={<Navigate to="/" replace />} />

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </LayoutProvider>
          </BrowserRouter>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
