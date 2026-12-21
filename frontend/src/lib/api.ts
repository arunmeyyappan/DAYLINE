import type { ApiEnvelope, ApiErrorPayload } from '../types';

const API_BASE =
  ((import.meta.env.VITE_API_URL as string | undefined)?.trim().replace(/\/$/, '')) ||
  '/api';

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

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        // FormData sets its own Content-Type with the multipart boundary.
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
      },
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

const GOOGLE_AUTH_ERRORS: Record<string, string> = {
  google_cancelled: 'Google sign-in was cancelled. You can try again anytime.',
  google_unavailable:
    'Google Sign-In is not configured on this server yet. Use email and password instead.',
  google_email_unverified:
    'Google has not verified that email address. Try another Google account.',
  google_conflict: 'That email is already linked to a different Google account.',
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
