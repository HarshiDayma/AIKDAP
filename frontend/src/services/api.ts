import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

/**
 * Mock mode is on unless explicitly disabled, so a fresh checkout renders the
 * full product with no backend running. Set `VITE_USE_MOCK_API=false` to talk
 * to the FastAPI service instead.
 */
export const USE_MOCK_API = import.meta.env.VITE_USE_MOCK_API !== 'false';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30_000,
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !USE_MOCK_API) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);

export type ApiConnectionState = 'online' | 'offline' | 'mock';

/** Powers the sidebar connection badge. */
export async function checkApiHealth(): Promise<{
  state: ApiConnectionState;
  latencyMs: number;
  version: string | null;
}> {
  if (USE_MOCK_API) {
    return { state: 'mock', latencyMs: 0, version: 'demo' };
  }

  const started = performance.now();
  try {
    const response = await api.get<{ version?: string }>('/health', { timeout: 5_000 });
    return {
      state: 'online',
      latencyMs: Math.round(performance.now() - started),
      version: response.data?.version ?? null,
    };
  } catch {
    return { state: 'offline', latencyMs: Math.round(performance.now() - started), version: null };
  }
}

export default api;
