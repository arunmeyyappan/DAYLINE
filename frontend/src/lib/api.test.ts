import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';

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
});
