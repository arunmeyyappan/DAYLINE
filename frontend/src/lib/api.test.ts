import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, resolveApiBase } from './api';

function mockFetch() {
  const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
    new Response(JSON.stringify({ success: true, data: { ok: true } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = 'dayline_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

describe('resolveApiBase', () => {
  it('falls back to the same-origin /api prefix when unset', () => {
    expect(resolveApiBase(undefined)).toBe('/api');
    expect(resolveApiBase('  ')).toBe('/api');
  });

  it('keeps an explicit /api prefix and strips trailing slashes', () => {
    expect(resolveApiBase('https://api.example.com/api/')).toBe('https://api.example.com/api');
    expect(resolveApiBase('/api')).toBe('/api');
  });

  it('appends /api when only the backend origin is provided', () => {
    expect(resolveApiBase('https://api.example.com')).toBe('https://api.example.com/api');
    expect(resolveApiBase('https://api.example.com/')).toBe('https://api.example.com/api');
  });
});

describe('api client CSRF handling', () => {
  it('echoes the CSRF cookie in the header for state-changing requests', async () => {
    document.cookie = 'dayline_csrf=abcdef123456; path=/';
    const fetchMock = mockFetch();

    await api.post('/tasks', { title: 'Test' });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers['X-CSRF-Token']).toBe('abcdef123456');
    expect(headers['Content-Type']).toBe('application/json');
    expect(init.credentials).toBe('include');
  });

  it('does not send the CSRF header for safe GET requests', async () => {
    document.cookie = 'dayline_csrf=abcdef123456; path=/';
    const fetchMock = mockFetch();

    await api.get('/tasks');

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers['X-CSRF-Token']).toBeUndefined();
  });

  it('captures the CSRF token from the response header for cross-origin deployments', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, _init?: RequestInit) => {
      const url = String(input);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (url.endsWith('/auth/me')) headers['X-CSRF-Token'] = 'deadbeef123456';
      return new Response(JSON.stringify({ success: true, data: { ok: true } }), {
        status: 200,
        headers,
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    await api.get('/auth/me');
    await api.patch('/settings', { theme: 'dark' });

    const init = fetchMock.mock.calls[1][1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers['X-CSRF-Token']).toBe('deadbeef123456');
  });
});
