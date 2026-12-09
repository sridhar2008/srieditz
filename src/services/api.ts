import axios from 'axios';
import { auth } from '../lib/firebase';
import { sanitizeUrl } from '../utils/url';

const rawApiBase =
  typeof import.meta.env?.VITE_API_BASE_URL === 'string'
    ? import.meta.env.VITE_API_BASE_URL.trim().replace(/\/+$/, '')
    : '';

export const apiOrigin = rawApiBase;

export class ApiHttpError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

export const api = axios.create({
  baseURL: rawApiBase ? `${rawApiBase}/api/v1` : '/api/v1',
  timeout: 30000,
});

api.interceptors.request.use(async (config) => {
  const currentUser = auth.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = typeof err?.response?.status === 'number' ? err.response.status : undefined;
    const message =
      err?.response?.data?.error ||
      err?.message ||
      'An unexpected network error occurred.';
    return Promise.reject(new ApiHttpError(message, status));
  }
);

export async function uploadStudioFiles(
  files: File[],
  scope: string
): Promise<Array<{ url: string; originalName: string; size: number; mimeType: string }>> {
  const formData = new FormData();
  formData.append('scope', scope);
  files.forEach((file) => formData.append('files', file));

  const res = await api.post('/uploads', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data.files || [];
}

export async function deleteStudioFile(url: string): Promise<void> {
  if (!url.startsWith('/api/v1/uploads/')) return;
  const route = url.replace(/^\/api\/v1/, '');
  await api.delete(route);
}

export async function fetchAuthIdentity(): Promise<{
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAdmin: boolean;
}> {
  const res = await api.get('/auth/me');
  return res.data;
}

export async function verifyTurnstileToken(
  token: string
): Promise<{ verified: boolean; mode?: string }> {
  const res = await api.post('/verify-turnstile', { token });
  return res.data;
}

export async function getProtectedMediaUrl(url: string): Promise<string> {
  const safe = sanitizeUrl(url);
  if (!safe) return '';
  if (!safe.startsWith('/api/v1/uploads/')) return safe;

  const parts = safe.split('/');
  const scope = parts[5] || '';
  const isPublicScope = scope === 'portfolio' || scope === 'banners' || scope === 'reviews';
  if (isPublicScope) {
    return `${rawApiBase}${safe}`;
  }

  const currentUser = auth.currentUser;
  if (!currentUser) return '';

  try {
    const res = await api.post<{ signedUrl?: string }>('/media/sign', { url: safe });
    if (res.data?.signedUrl) {
      return `${rawApiBase}${res.data.signedUrl}`;
    }
  } catch {
    // Fallback if static deployment has no media-signing API
  }
  return `${rawApiBase}${safe}`;
}
