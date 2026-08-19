import api, { USE_MOCK_API } from './api';
import { sleep } from '@/lib/utils';

export interface LoginCredentials {
  username: string;
  password: string;
}

export interface RegisterData {
  email: string;
  username: string;
  password: string;
  full_name?: string;
  bio?: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface User {
  id: number;
  email: string;
  username: string;
  full_name?: string;
  bio?: string;
  is_active: boolean;
  is_superuser: boolean;
  avatar_url?: string;
  created_at: string;
  updated_at?: string;
  last_login?: string;
}

export const authService = {
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    if (USE_MOCK_API) {
      await sleep(300);
      return {
        access_token: 'mock_access_token_demo',
        refresh_token: 'mock_refresh_token_demo',
        token_type: 'bearer',
      };
    }

    const formData = new FormData();
    formData.append('username', credentials.username);
    formData.append('password', credentials.password);

    const response = await api.post<AuthResponse>('/api/auth/login', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  async register(data: RegisterData): Promise<User> {
    if (USE_MOCK_API) {
      await sleep(300);
      return {
        id: 1,
        email: data.email || 'user@aikdap.dev',
        username: data.username || 'demo_user',
        full_name: data.full_name || 'Demo User',
        bio: data.bio || '',
        is_active: true,
        is_superuser: false,
        created_at: new Date().toISOString(),
      };
    }

    const response = await api.post<User>('/api/auth/register', data);
    return response.data;
  },

  async getCurrentUser(): Promise<User> {
    if (USE_MOCK_API) {
      await sleep(150);
      return {
        id: 1,
        email: 'user@aikdap.dev',
        username: 'demo_user',
        full_name: 'Demo User',
        is_active: true,
        is_superuser: false,
        created_at: new Date().toISOString(),
      };
    }

    const response = await api.get<User>('/api/auth/me');
    return response.data;
  },

  async logout(refreshToken: string): Promise<void> {
    if (USE_MOCK_API) {
      await sleep(100);
      return;
    }
    await api.post('/api/auth/logout', { refresh_token: refreshToken });
  },

  async refreshToken(refreshToken: string): Promise<{ access_token: string; token_type: string }> {
    if (USE_MOCK_API) {
      await sleep(100);
      return { access_token: 'mock_access_token_demo', token_type: 'bearer' };
    }
    const response = await api.post('/api/auth/refresh', { refresh_token: refreshToken });
    return response.data;
  },
};
