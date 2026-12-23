import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse, type JsonBodyType } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { env } from '@/config/env';
import { sessions } from '@/lib/session';
import { API, orgToken, platformToken } from '../api/helpers';
import '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';

const PASSWORD = 'clave-super-secreta';
const ORGS = [
  { id: 'a'.repeat(24), name: 'Clínica Sol' },
  { id: 'b'.repeat(24), name: 'Agencia Luna' },
  { id: 'c'.repeat(24), name: '' },
];

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
  localStorage.clear();
});
afterAll(() => server.close());

const apiError = (
  status: number,
  code: string,
  details?: JsonBodyType,
  headers?: Record<string, string>,
) =>
  HttpResponse.json(
    { error: { code, message: 'server text', details } },
    headers ? { status, headers } : { status },
  );

const orgRequired = () =>
  apiError(400, 'ORG_REQUIRED', { orgIds: ORGS.map((org) => org.id), orgs: ORGS });

type Body = Record<string, unknown>;

/** Responde con cada resolutor en orden (el último se repite) y guarda los cuerpos. */
function onPost(path: string, ...responses: (() => Response)[]) {
  const bodies: Body[] = [];
  server.use(
    http.post(`${API}${path}`, async ({ request }) => {
      bodies.push((await request.json()) as Body);
      const next = responses[Math.min(bodies.length, responses.length) - 1] ?? HttpResponse.error;
      return next();
    }),
  );
  return bodies;
}

const ok = (token: string) => () => HttpResponse.json({ token });

const button = (name: string) => screen.getByRole('button', { name });
const emailInput = () => screen.getByLabelText('Correo');
const passwordInput = () => screen.getByLabelText('Contraseña');
const codeInput = () => screen.getByLabelText('Código de 6 dígitos');

async function open(path: string, title = 'Entrar') {
  const app = renderAt(path);
  await screen.findByRole('heading', { level: 1, name: title });
  return app;
}

async function fillCredentials() {
  await userEvent.type(emailInput(), 'ana@ejemplo.com');
  await userEvent.type(passwordInput(), PASSWORD);
}

async function submitOrg() {
  await fillCredentials();
  await userEvent.click(button('Entrar'));
}

function expectNoPasswordStored(queryClient: ReturnType<typeof renderAt>['queryClient']) {
  const dump = JSON.stringify([
    { ...sessionStorage },
    { ...localStorage },
    queryClient
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state),
  ]);
  expect(dump).not.toContain(PASSWORD);
}

describe('/login', () => {
  it('entra y va al destino seguro', async () => {
    const bodies = onPost('/auth/login', ok(orgToken()));
    const { router, queryClient } = await open('/login?destino=%2Fapp%2Fmiembros%3Fx%3D1');
    await submitOrg();

    await waitFor(() => expect(router.state.location.pathname).toBe('/app/miembros'));
    expect(router.state.location.search).toBe('?x=1');
    expect(router.state.historyAction).toBe('REPLACE');
    expect(sessions.get('org').status).toBe('active');
    expect(bodies).toEqual([{ email: 'ana@ejemplo.com', password: PASSWORD }]);
    expectNoPasswordStored(queryClient);
  });

  it.each(['https://malo.example/app', '//malo.example/app', '/plataforma'])(
    'ignora el destino %s',
    async (destination) => {
      onPost('/auth/login', ok(orgToken()));
      const { router } = await open(`/login?destino=${encodeURIComponent(destination)}`);
      await submitOrg();
      await waitFor(() => expect(router.state.location.pathname).toBe('/app'));
    },
  );

  it('con varias organizaciones muestra sus nombres y reenvía con orgId', async () => {
    const bodies = onPost('/auth/login', orgRequired, ok(orgToken()));
    const { router, queryClient } = await open('/login');
    await submitOrg();

    const step = await screen.findByRole('heading', { level: 2, name: 'Elige tu organización' });
    expect(step).toHaveFocus();
    expect(button('Clínica Sol')).toBeInTheDocument();
    expect(button('Organización sin nombre 3')).toBeInTheDocument();
    await waitFor(() => expectNoPasswordStored(queryClient));

    await userEvent.click(button('Agencia Luna'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/app'));
    expect(bodies[1]).toEqual({
      email: 'ana@ejemplo.com',
      password: PASSWORD,
      orgId: 'b'.repeat(24),
    });
    expectNoPasswordStored(queryClient);
  });

  it('«Usar otra cuenta» vuelve con los campos vacíos', async () => {
    onPost('/auth/login', orgRequired);
    await open('/login');
    await submitOrg();
    await userEvent.click(await screen.findByRole('button', { name: 'Usar otra cuenta' }));
    expect(emailInput()).toHaveValue('');
    expect(emailInput()).toHaveFocus();
    expect(passwordInput()).toHaveValue('');
  });

  it.each([
    ['ORG_SUSPENDED', 'La organización está suspendida.'],
    ['ORG_NOT_ACTIVE', 'La organización todavía no está activa.'],
  ])('%s: avisa y deja elegir otra', async (code, message) => {
    const bodies = onPost(
      '/auth/login',
      orgRequired,
      () => apiError(403, code),
      ok(orgToken()),
    );
    const { router } = await open('/login');
    await submitOrg();
    await userEvent.click(await screen.findByRole('button', { name: 'Clínica Sol' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('alert')).toHaveTextContent('Clínica Sol');
    await userEvent.click(button('Agencia Luna'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/app'));
    expect(bodies).toHaveLength(3);
  });

  it('con una sola organización suspendida muestra el aviso', async () => {
    onPost('/auth/login', () => apiError(403, 'ORG_SUSPENDED'));
    await open('/login');
    await submitOrg();
    expect(await screen.findByRole('alert')).toHaveTextContent('La organización está suspendida.');
  });

  it('con details que no cumplen muestra el mensaje genérico', async () => {
    onPost('/auth/login', () => apiError(400, 'ORG_REQUIRED', { orgs: 'no' }));
    await open('/login');
    await submitOrg();
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal.');
    expect(screen.queryByRole('heading', { name: 'Elige tu organización' })).not.toBeInTheDocument();
  });

  it('credenciales incorrectas: conserva lo escrito y no menciona el código', async () => {
    onPost('/auth/login', () => apiError(401, 'INVALID_CREDENTIALS'));
    const { queryClient } = await open('/login');
    await submitOrg();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('El correo o la contraseña no son correctos.');
    expect(alert).not.toHaveTextContent('código');
    expect(emailInput()).toHaveValue('ana@ejemplo.com');
    expect(passwordInput()).toHaveValue(PASSWORD);
    await waitFor(() => expectNoPasswordStored(queryClient));
  });

  it('429 dice cuánto esperar', async () => {
    onPost('/auth/login', () =>
      apiError(429, 'RATE_LIMITED', undefined, { 'Retry-After': '60' }),
    );
    await open('/login');
    await submitOrg();
    expect(await screen.findByRole('alert')).toHaveTextContent('Prueba de nuevo en 1 minuto.');
  });

  it('valida antes de enviar', async () => {
    await open('/login');
    await userEvent.click(button('Entrar'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Escribe tu correo.');
    expect(screen.getByRole('alert')).toHaveTextContent('Escribe tu contraseña.');
  });

  it('rechaza un token de otro ámbito', async () => {
    onPost('/auth/login', ok(platformToken()));
    const { router } = await open('/login');
    await submitOrg();
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal.');
    expect(router.state.location.pathname).toBe('/login');
    expect(sessions.get('org').status).toBe('none');
    expect(sessions.get('platform').status).toBe('none');
  });

  it('con sesión activa redirige', async () => {
    signIn('owner');
    const { router } = renderAt('/login?destino=%2Fapp%2Fplantillas');
    await waitFor(() => expect(router.state.location.pathname).toBe('/app/plantillas'));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('con sesión vencida muestra el login, con enlace para solicitar acceso', async () => {
    signIn('owner');
    sessions.expire('org', sessions.getToken('org') ?? '');
    const { router } = await open('/login');
    expect(router.state.location.pathname).toBe('/login');
    expect(screen.getByRole('link', { name: 'Solicita acceso' })).toHaveAttribute(
      'href',
      '/solicitar',
    );
  });
});

describe('/plataforma/login', () => {
  const openPlatform = (path = '/plataforma/login') => open(path, 'Entrar a la plataforma');

  it.each(['123 456', '123-456'])('acepta el código pegado «%s» y entra', async (code) => {
    const bodies = onPost('/platform/auth/login', ok(platformToken()));
    const { router, queryClient } = await openPlatform(
      '/plataforma/login?destino=%2Fplataforma%2Fplantillas',
    );
    await fillCredentials();
    await userEvent.click(codeInput());
    await userEvent.paste(code);
    expect(codeInput()).toHaveValue('123456');
    expect(codeInput()).toHaveAttribute('inputmode', 'numeric');
    expect(codeInput()).toHaveAttribute('autocomplete', 'one-time-code');
    await userEvent.click(button('Entrar'));

    await waitFor(() => expect(router.state.location.pathname).toBe('/plataforma/plantillas'));
    expect(bodies).toEqual([{ email: 'ana@ejemplo.com', password: PASSWORD, totp: '123456' }]);
    expect(sessions.get('platform').status).toBe('active');
    expectNoPasswordStored(queryClient);
  });

  it('tras un fallo vacía solo el código', async () => {
    onPost('/platform/auth/login', () => apiError(401, 'INVALID_CREDENTIALS'));
    const { queryClient } = await openPlatform();
    await fillCredentials();
    await userEvent.type(codeInput(), '123456');
    await userEvent.click(button('Entrar'));

    expect(await screen.findByRole('alert')).toHaveTextContent('El código pudo haber vencido');
    expect(codeInput()).toHaveValue('');
    expect(emailInput()).toHaveValue('ana@ejemplo.com');
    expect(passwordInput()).toHaveValue(PASSWORD);
    await waitFor(() => expectNoPasswordStored(queryClient));
  });

  it('un 429 no borra el código', async () => {
    onPost('/platform/auth/login', () =>
      apiError(429, 'RATE_LIMITED', undefined, { 'Retry-After': '120' }),
    );
    await openPlatform();
    await fillCredentials();
    await userEvent.type(codeInput(), '123456');
    await userEvent.click(button('Entrar'));
    expect(await screen.findByRole('alert')).toHaveTextContent('en 2 minutos');
    expect(codeInput()).toHaveValue('123456');
  });

  it('sin segundo factor entra solo con correo y contraseña', async () => {
    env.VITE_PLATFORM_TOTP = 'off';
    try {
      const bodies = onPost(
        '/platform/auth/login',
        () => apiError(401, 'INVALID_CREDENTIALS'),
        ok(platformToken()),
      );
      const { router } = await openPlatform();
      expect(screen.queryByLabelText('Código de 6 dígitos')).not.toBeInTheDocument();
      await fillCredentials();
      await userEvent.click(button('Entrar'));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'El correo o la contraseña no son correctos.',
      );
      await userEvent.click(button('Entrar'));
      await waitFor(() => expect(router.state.location.pathname).toBe('/plataforma'));
      expect(bodies[1]).toEqual({ email: 'ana@ejemplo.com', password: PASSWORD });
    } finally {
      env.VITE_PLATFORM_TOTP = 'on';
    }
  });

  it('pide los 6 dígitos', async () => {
    await openPlatform();
    await fillCredentials();
    await userEvent.type(codeInput(), '123');
    await userEvent.click(button('Entrar'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Escribe los 6 dígitos del código.');
  });

  it('rechaza un token de organización', async () => {
    onPost('/platform/auth/login', ok(orgToken()));
    await openPlatform();
    await fillCredentials();
    await userEvent.type(codeInput(), '123456');
    await userEvent.click(button('Entrar'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Algo salió mal.');
    expect(sessions.get('platform').status).toBe('none');
    expect(sessions.get('org').status).toBe('none');
  });

  it('con sesión activa redirige al panel', async () => {
    sessions.start('platform', platformToken());
    const { router } = renderAt('/plataforma/login');
    await waitFor(() => expect(router.state.location.pathname).toBe('/plataforma'));
  });
});
