import type { ApiEnvelope, ApiErrorPayload } from '../types';

/**
 * Resolves the API base URL from VITE_API_URL.
 *
 * Accepts either the backend origin (`https://api.example.com`) or the full API
 * prefix (`https://api.example.com/api`), so a missing `/api` suffix does not
 * silently send requests to the frontend host in production.
 */
export function resolveApiBase(raw: string | undefined): string {
  const trimmed = raw?.trim().replace(/\/+$/, '');
  if (!trimmed) return '/api';
  if (/^https?:\/\/[^/]+$/i.test(trimmed)) return `${trimmed}/api`;
  return trimmed;
}

const API_BASE = resolveApiBase(import.meta.env.VITE_API_URL as string | undefined);

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    code = 'REQUEST_FAILED',
    details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface FieldError {
  path: string;
  message: string;
}

/** Extracts inline field errors returned by the API validator. */
export function getFieldErrors(error: unknown): FieldError[] {
  if (error instanceof ApiError && Array.isArray(error.details)) {
    return error.details.filter(
      (entry): entry is FieldError =>
        typeof entry === 'object' &&
        entry !== null &&
        'path' in entry &&
        'message' in entry &&
        typeof (entry as FieldError).path === 'string' &&
        typeof (entry as FieldError).message === 'string',
    );
  }
  return [];
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'Something went wrong. Please try again.';
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF token captured from the API's `X-CSRF-Token` response header. This is
 * required when the frontend and API are on different origins: the frontend
 * cannot read the API's CSRF cookie via document.cookie, but CORS lets it read
 * the exposed response header.
 */
let csrfTokenFromApi: string | null = null;

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  for (const part of document.cookie.split(';')) {
    const [rawKey, ...rest] = part.trim().split('=');
    if (rawKey === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function captureCsrfToken(response: Response): void {
  const token = response.headers.get('X-CSRF-Token');
  if (token) csrfTokenFromApi = token;
}

function getCsrfToken(): string | null {
  return csrfTokenFromApi ?? readCookie('dayline_csrf');
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };
  // FormData sets its own Content-Type with the multipart boundary.
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  // Double-submit CSRF token for cookie-authenticated state-changing requests.
  if (!SAFE_METHODS.has(method.toUpperCase())) {
    const csrfToken = getCsrfToken();
    if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers,
      body:
        body === undefined
          ? undefined
          : isForm
            ? (body as FormData)
            : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      'Unable to reach DAYLINE. Check your connection and try again.',
      0,
      'NETWORK_ERROR',
    );
  }
  captureCsrfToken(response);

  let payload: ApiEnvelope<T> | null = null;
  const text = await response.text();
  if (text) {
    try {
      payload = JSON.parse(text) as ApiEnvelope<T>;
    } catch {
      payload = null;
    }
  }

  if (!response.ok || !payload || payload.success === false) {
    const errorPayload: ApiErrorPayload | undefined = payload?.error;
    throw new ApiError(
      errorPayload?.message ?? `Request failed (${response.status}). Please try again.`,
      response.status,
      errorPayload?.code ?? 'REQUEST_FAILED',
      errorPayload?.details,
    );
  }

  return payload.data;
}

function withQuery(path: string, params?: Record<string, unknown>): string {
  if (!params) return path;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export const googleAuthUrl = `${API_BASE}/auth/google`;
export const googleLinkUrl = `${API_BASE}/auth/google/link`;

const GOOGLE_AUTH_ERRORS: Record<string, string> = {
  google_cancelled: 'Google sign-in was cancelled. You can try again anytime.',
  google_unavailable:
    'Google Sign-In is not configured on this server yet. Use email and password instead.',
  google_email_unverified:
    'Google has not verified that email address. Try another Google account.',
  google_conflict: 'That email is already linked to a different Google account.',
  google_already_linked:
    'Your account is already linked to a different Google account. Unlink it first.',
  google_email_mismatch:
    'Use the Google account whose email matches your DAYLINE email address.',
  google_failed: 'Google sign-in could not be completed. Please try again.',
};

export function googleAuthErrorMessage(code: string | null): string | undefined {
  if (!code) return undefined;
  return GOOGLE_AUTH_ERRORS[code] ?? GOOGLE_AUTH_ERRORS.google_failed;
}

export const api = {
  get: <T>(path: string, params?: Record<string, unknown>) =>
    request<T>('GET', withQuery(path, params)),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string, body?: unknown) => request<T>('DELETE', path, body),
  /** Multipart upload (e.g. avatar images). The browser sets the Content-Type boundary. */
  upload: <T>(path: string, formData: FormData) =>
    request<T>('POST', path, formData),
};

/** Downloads the user's calendar as an ICS document (plain text, not JSON). */
export async function downloadEventsIcs(): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}/events/export.ics`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: 'text/calendar' },
    });
  } catch {
    throw new ApiError(
      'Unable to reach DAYLINE. Check your connection and try again.',
      0,
      'NETWORK_ERROR',
    );
  }
  if (!response.ok) {
    throw new ApiError(
      `Calendar export failed (${response.status}). Please try again.`,
      response.status,
    );
  }
  return response.text();
}

function triggerDownload(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

async function downloadFromApi(
  path: string,
  fallbackFilename: string,
  accept: string,
): Promise<Blob> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: 'GET',
      credentials: 'include',
      headers: { Accept: accept },
    });
  } catch {
    throw new ApiError(
      'Unable to reach DAYLINE. Check your connection and try again.',
      0,
      'NETWORK_ERROR',
    );
  }
  if (!response.ok) {
    let message = `Download failed (${response.status}). Please try again.`;
    try {
      const payload = (await response.json()) as ApiEnvelope<unknown>;
      if (payload?.error?.message) message = payload.error.message;
    } catch {
      // Ignore non-JSON error bodies.
    }
    throw new ApiError(message, response.status);
  }
  const blob = await response.blob();
  const disposition = response.headers.get('content-disposition') ?? '';
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  triggerDownload(blob, match?.[1] ?? fallbackFilename);
  return blob;
}

/** Downloads the analytics report for a range as CSV or PDF. */
export function downloadAnalyticsExport(
  from: string,
  to: string,
  format: 'csv' | 'pdf',
): Promise<Blob> {
  return downloadFromApi(
    `/analytics/export?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&format=${format}`,
    `dayline-analytics-${from}-to-${to}.${format}`,
    format === 'pdf' ? 'application/pdf' : 'text/csv',
  );
}

/** Downloads a complete JSON backup of the signed-in user's data. */
export function downloadFullDataExport(): Promise<Blob> {
  return downloadFromApi(
    '/export/full',
    'dayline-data-export.json',
    'application/json',
  );
}

/** Gets the VAPID public key for Web Push. */
export async function getVapidPublicKey(): Promise<string> {
  const data = await api.get<{ publicKey: string }>('/push/vapid');
  return data.publicKey;
}

/** Subscribes the current user to push notifications. */
export async function subscribePush(subscription: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}): Promise<{ success: boolean }> {
  return api.post('/push/subscribe', { subscription });
}

/** Unsubscribes the current user from push notifications. */
export async function unsubscribePush(endpoint: string): Promise<{ success: boolean }> {
  return api.delete(`/push/subscribe/${encodeURIComponent(endpoint)}`);
}

/** Lists the current user's push subscriptions. */
export async function listPushSubscriptions(): Promise<{ subscriptions: Array<{ endpoint: string }> }> {
  return api.get('/push/subscriptions');
}

/** Sends a test push notification to the current user. */
export async function testPush(payload: { title?: string; body?: string }): Promise<{ sent: number; failed: number }> {
  return api.post('/push/test', payload);
}
