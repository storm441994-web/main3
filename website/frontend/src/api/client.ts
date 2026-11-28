import type { RoleCode } from '@syndicate/shared';

export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api/v1';

export interface SessionUser {
  id: number;
  email: string;
  fullName: string;
  phone: string;
  role: RoleCode;
  governorateId: number | null;
  committeeId: number | null;
  vendorId: number | null;
  memberId: number | null;
}

const TOKEN_KEY = 'syndicate_auth_token';
const USER_KEY = 'syndicate_auth_user';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): SessionUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SessionUser;
  } catch {
    return null;
  }
}

export function saveSession(token: string, user: SessionUser): void {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    const errMsg =
      typeof data === 'object' && data && 'message' in data
        ? String((data as { message: string }).message)
        : `خطأ في الخادم (${res.status})`;
    const error = new Error(errMsg) as Error & { code?: string; status?: number };
    error.status = res.status;
    if (typeof data === 'object' && data && 'error' in data) {
      error.code = String((data as { error: string }).error);
    }
    throw error;
  }
  return data as T;
}

export async function openPrivateFile(fileId: number): Promise<void> {
  const token = getStoredToken();
  const res = await fetch(`${API_BASE}/files/private/${fileId}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? 'غير مصرح بالوصول إلى الملف');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank', 'noopener,noreferrer');
}
