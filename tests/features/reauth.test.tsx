import { useMutation, useQuery } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useState } from 'react';
import { createMemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { createQueryClient } from '@/api/query-client';
import { App } from '@/App';
import { sessions } from '@/lib/session';
import { API, fakeJwt } from '../api/helpers';
import '../components/dom-polyfills';
import { resetSessions, server } from '../routes/app.helpers';

const PASSWORD = 'clave-super-secreta';
const MISMATCH =
  'Esa cuenta es distinta de la que tenía la sesión abierta. Entra con la misma o cierra sesión.';

const orgJwt = (iat: number, sub = 'u1', orgId = 'o1', role = 'editor') =>
  fakeJwt({ sub, kind: 'org', orgId, role, iat, exp: 4102444800 });
const platformJwt = (iat: number, sub = 'p1') =>
  fakeJwt({ sub, kind: 'platform', iat, exp: 4102444800 });

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const apiError = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'server text' } }, { status });

/** Solo responde bien a los tokens vigentes; al resto, 401. */
function api(valid: Set<string>) {
  const calls = { get: 0, put: 0 };
  const guard = (request: Request) =>
    valid.has(request.headers.get('authorization')?.replace('Bearer ', '') ?? '')
      ? HttpResponse.json({ name: 'Clínica Sol' })
      : apiError(401, 'UNAUTHORIZED');
  server.use(
    http.get(`${API}/org`, ({ request }) => {
      calls.get += 1;
      return guard(request);
    }),
    http.put(`${API}/forms/f1/draft`, ({ request }) => {
      calls.put += 1;
      return guard(request);
    }),
  );
  return calls;
}

function onLogin(path: string, ...tokens: string[]) {
  const bodies: Record<string, unknown>[] = [];
  server.use(
    http.post(`${API}${path}`, async ({ request }) => {
      bodies.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json({ token: tokens[Math.min(bodies.length, tokens.length) - 1] });
    }),
  );
  return bodies;
}

const submitted = vi.fn();

/** Una pantalla con datos, una edición sin guardar y un formulario propio. */
function Screen() {
  const [text, setText] = useState('');
  const query = useQuery({
    queryKey: ['org'],
    queryFn: () => apiRequest<string, { name: string }>(endpoints.getOrg),
    retry: false,
  });
  const save = useMutation({
    mutationFn: () => apiRequest(endpoints.saveDraft, { params: { id: 'f1' }, body: { text } }),
  });
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submitted();
      }}
    >
      <p>{query.isError ? 'consulta fallida' : (query.data?.name ?? 'cargando')}</p>
      <label htmlFor="nota">Nota</label>
      <input id="nota" value={text} onChange={(event) => setText(event.target.value)} />
      <button type="button" onClick={() => save.mutate()}>
        Guardar
      </button>
      <button type="button" onClick={() => void query.refetch()}>
        Actualizar
      </button>
    </form>
  );
}

function open(scope: 'org' | 'platform' = 'org') {
  const base = scope === 'org' ? '/app' : '/plataforma';
  const router = createMemoryRouter(
    [
      {
        path: base,
        lazy: () =>
          scope === 'org' ? import('@/routes/org/layout') : import('@/routes/platform/layout'),
        children: [{ path: 'prueba', element: <Screen /> }],
      },
      { path: '/login', element: <h1>Entrar</h1> },
      { path: '/plataforma/login', element: <h1>Entrar</h1> },
    ],
    { initialEntries: [`${base}/prueba`] },
  );
  const queryClient = createQueryClient();
  render(<App router={router} queryClient={queryClient} />);
  return { router, queryClient };
}

const dialog = () => screen.queryByRole('dialog', { name: 'Tu sesión venció' });
const note = () => screen.getByLabelText('Nota', { selector: 'input' });
const button = (name: string) => screen.getByRole('button', { name });

/** Abre una pantalla, escribe y deja vencer el token con un 401 real al guardar. */
async function expireWhileEditing() {
  const old = orgJwt(1);
  sessions.start('org', old);
  const valid = new Set([old]);
  const calls = api(valid);
  const app = open();
  await screen.findByText('Clínica Sol');
  await userEvent.type(note(), 'texto sin guardar');

  valid.clear();
  await userEvent.click(button('Actualizar'));
  await screen.findByRole('dialog', { name: 'Tu sesión venció' });
  return { ...app, old, valid, calls };
}

async function enter() {
  await userEvent.type(screen.getByLabelText('Correo'), 'ana@ejemplo.com');
  await userEvent.type(screen.getByLabelText('Contraseña'), PASSWORD);
  await userEvent.click(button('Entrar'));
}

describe('reingreso', () => {
  it('vence a mitad de una edición y no se pierde nada', async () => {
    const old = orgJwt(1);
    const fresh = orgJwt(2, 'u1', 'o1', 'owner');
    sessions.start('org', old);
    const valid = new Set([old]);
    const calls = api(valid);
    const { queryClient, router } = open();
    await screen.findByText('Clínica Sol');
    await userEvent.type(note(), 'texto sin guardar');
    queryClient.setQueryData(['otro'], 1);
    const input = note();

    valid.clear();
    await userEvent.click(button('Guardar'));
    await screen.findByRole('dialog', { name: 'Tu sesión venció' });
    expect(screen.getByText(/lo que tenías en pantalla sigue ahí/i)).toBeInTheDocument();
    await act(() => queryClient.invalidateQueries({ queryKey: ['org'] }));
    await screen.findByText('consulta fallida');

    valid.add(fresh);
    const bodies = onLogin('/auth/login', fresh);
    const before = calls.get;
    await enter();

    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(await screen.findByText('Clínica Sol')).toBeInTheDocument();
    expect(bodies[0]).toMatchObject({ orgId: 'o1' });
    expect(note()).toBe(input);
    expect(input).toHaveValue('texto sin guardar');
    expect(calls.get).toBe(before + 1);
    expect(calls.put).toBe(1);
    expect(queryClient.getQueryData(['otro'])).toBe(1);
    expect(router.state.location.pathname).toBe('/app/prueba');
    expect(sessions.get('org')).toMatchObject({ status: 'active', claims: { role: 'owner' } });
    expect(JSON.stringify({ ...sessionStorage, ...localStorage })).not.toContain(PASSWORD);
  });

  it.each([
    ['otra persona', orgJwt(2, 'u2')],
    ['otra organización', orgJwt(2, 'u1', 'o2')],
  ])('rechaza la cuenta de %s sin perder nada', async (_, other) => {
    const { old, queryClient } = await expireWhileEditing();
    queryClient.setQueryData(['otro'], 1);
    onLogin('/auth/login', other);
    await enter();

    expect(await screen.findByText(MISMATCH)).toBeInTheDocument();
    expect(dialog()).toBeInTheDocument();
    expect(sessions.getToken('org')).toBe(old);
    expect(sessions.get('org').status).toBe('expired');
    expect(queryClient.getQueryData(['otro'])).toBe(1);
    expect(screen.getByDisplayValue('texto sin guardar')).toBeInTheDocument();
  });

  it('se cierra con Escape, deja el aviso y se reabre', async () => {
    const { old } = await expireWhileEditing();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('main')).toContainElement(document.activeElement as HTMLElement));
    expect(note()).toHaveValue('texto sin guardar');

    act(() => sessions.expire('org', old));
    await userEvent.click(button('Actualizar'));
    expect(dialog()).not.toBeInTheDocument();

    await userEvent.click(button('Volver a entrar'));
    expect(dialog()).toBeInTheDocument();
    await userEvent.click(button('Cerrar'));
    await waitFor(() => expect(button('Volver a entrar')).toHaveFocus());
  });

  it('devuelve el foco a donde estaba', async () => {
    signInExpiring();
    open();
    await screen.findByText('Clínica Sol');
    await userEvent.click(note());

    act(() => sessions.expire('org', sessions.getToken('org') ?? ''));
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(note()).toHaveFocus());
  });

  it('permite cerrar sesión desde el modal', async () => {
    const { router } = await expireWhileEditing();
    await userEvent.click(button('Cerrar sesión'));
    await screen.findByRole('heading', { name: 'Entrar' });
    expect(router.state.location.search).toBe('');
    expect(sessions.get('org').status).toBe('none');
  });

  it('su envío no llega a los formularios de la pantalla', async () => {
    submitted.mockClear();
    const { valid } = await expireWhileEditing();
    const fresh = orgJwt(2);
    valid.add(fresh);
    onLogin('/auth/login', fresh);
    await enter();
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(submitted).not.toHaveBeenCalled();
  });

  it('en la plataforma pide el código y no toca la sesión de organización', async () => {
    const old = platformJwt(1);
    const fresh = platformJwt(2);
    sessions.start('org', orgJwt(1));
    sessions.start('platform', old);
    api(new Set([orgJwt(1)]));
    open('platform');
    await screen.findByLabelText('Nota');
    act(() => sessions.expire('platform', old));
    await screen.findByRole('dialog', { name: 'Tu sesión venció' });
    const bodies = onLogin('/platform/auth/login', platformJwt(2, 'p2'), fresh);
    await userEvent.type(screen.getByLabelText('Código de 6 dígitos'), '123456');
    await enter();
    expect(await screen.findByText(MISMATCH)).toBeInTheDocument();

    await userEvent.click(button('Entrar'));
    await waitFor(() => expect(dialog()).not.toBeInTheDocument());
    expect(bodies[1]).toMatchObject({ totp: '123456' });
    expect(sessions.getToken('platform')).toBe(fresh);
    expect(sessions.get('org').status).toBe('active');
  });
});

/** Sesión vigente con la API que la acepta. */
function signInExpiring() {
  const token = orgJwt(1);
  sessions.start('org', token);
  api(new Set([token]));
  return token;
}

describe('MEMBERSHIP_REVOKED', () => {
  it('cierra la sesión de organización y avisa una sola vez', async () => {
    const notify = vi.spyOn(toast, 'error');
    signInExpiring();
    sessions.start('platform', platformJwt(1));
    const { router } = open();
    await screen.findByText('Clínica Sol');
    server.use(http.get(`${API}/org`, () => apiError(403, 'MEMBERSHIP_REVOKED')));

    await act(() =>
      Promise.allSettled([apiRequest(endpoints.getOrg), apiRequest(endpoints.getOrg)]),
    );

    await screen.findByRole('heading', { name: 'Entrar' });
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('');
    expect(sessions.get('org').status).toBe('none');
    expect(sessions.get('platform').status).toBe('active');
    expect(notify).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Ya no eres parte de esta organización.')).toBeInTheDocument();
  });

  it('se ignora si el token enviado ya no es el actual', async () => {
    const notify = vi.spyOn(toast, 'error');
    const old = signInExpiring();
    open();
    await screen.findByText('Clínica Sol');
    const fresh = orgJwt(2, 'u1', 'o2');
    server.use(
      http.get(`${API}/org`, ({ request }) => {
        // Al cambiar de organización la pantalla vuelve a pedirla, ya con el token nuevo.
        if (request.headers.get('authorization') !== `Bearer ${old}`) {
          return HttpResponse.json({ name: 'Agencia Luna' });
        }
        sessions.start('org', fresh);
        return apiError(403, 'MEMBERSHIP_REVOKED');
      }),
    );

    await act(() => Promise.allSettled([apiRequest(endpoints.getOrg)]));
    await screen.findByText('Agencia Luna');

    expect(sessions.getToken('org')).toBe(fresh);
    expect(notify).not.toHaveBeenCalled();
  });
});
