import { render } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { App } from '@/App';
import { createQueryClient } from '@/api/query-client';
import { sessions } from '@/lib/session';
import { routes } from '@/routes/routes';
import { fakeJwt } from '../api/helpers';

export const healthUrl = () => new URL('/health', location.origin).href;

export const server = setupServer(
  http.get(healthUrl(), () => HttpResponse.json({ status: 'ok', db: 'up' })),
);

export function signIn(role: 'owner' | 'editor' | 'viewer', sub = 'u1', orgId = 'o1') {
  sessions.start('org', fakeJwt({ sub, kind: 'org', orgId, role, exp: 4102444800 }));
}

export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = createQueryClient();
  return { router, queryClient, ...render(<App router={router} queryClient={queryClient} />) };
}

export function resetSessions() {
  sessions.clear('org');
  sessions.clear('platform');
  sessionStorage.clear();
}
