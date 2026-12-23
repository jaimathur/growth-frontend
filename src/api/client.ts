import { session } from './session';

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '/api/v1';

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

export function messageOf(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Something went wrong. Please try again.';
}

// FastAPI errors: {detail: "text"} or {detail: [{loc, msg}, ...]} for validation failures.
function errorMessage(body: unknown, fallback: string): string {
  const detail = (body as { detail?: unknown } | null)?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return (detail as { loc?: unknown[]; msg?: string }[]).map(d => {
      const field = d.loc?.filter(p => p !== 'body').join('.').replaceAll('_', ' ');
      const msg = String(d.msg).replace(/^Value error, /, '');
      return field ? `${field}: ${msg}` : msg;
    }).join('; ');
  }
  return fallback;
}

function retryHint(res: Response): string {
  const seconds = Number(res.headers.get('Retry-After'));
  if (res.status !== 429 || !seconds) return '';
  const minutes = Math.ceil(seconds / 60);
  return ` (in about ${minutes} minute${minutes === 1 ? '' : 's'})`;
}

type Options = { body?: unknown; query?: Record<string, string | number | undefined> };

export async function request<T>(method: string, path: string, { body, query = {} }: Options = {}): Promise<T> {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== '') qs.set(k, String(v));
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const sentToken = session.token;
  if (sentToken) headers['Authorization'] = `Bearer ${sentToken}`;

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${qs.size ? `?${qs}` : ''}`, {
      method, headers, body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }
  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    // An expired session (not a failed login) sends the user back to the login screen, once.
    if (res.status === 401 && sentToken && session.token === sentToken) {
      session.token = null;
      session.onExpired();
    }
    throw new ApiError(res.status, errorMessage(data, `Request failed (${res.status})`) + retryHint(res));
  }
  return data as T;
}
