import { render, screen } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { queryClient } from './lib/queryClient';
import { useAuthStore } from './stores/authStore';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('App routing', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders the lazy login page for guests when /auth/me returns 401', async () => {
    useAuthStore.setState({ user: null, settings: null, status: 'loading' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(401, {
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
        }),
      ),
    );

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter
          initialEntries={['/login']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Welcome back')).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /continue with google/i }),
    ).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('guest');
  });

  it('redirects guests from protected app routes to the login page', async () => {
    // Bootstrap resolves once per page load; this test starts from the guest state.
    useAuthStore.setState({ user: null, settings: null, status: 'guest' });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse(401, {
          success: false,
          error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
        }),
      ),
    );

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter
          initialEntries={['/tasks?task=abc']}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Welcome back')).toBeInTheDocument();
    expect(useAuthStore.getState().status).toBe('guest');
  });
});
