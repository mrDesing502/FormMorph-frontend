import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessions } from '@/lib/session';
import { platformToken } from '../api/helpers';
import '../components/dom-polyfills';
import { healthUrl, renderAt, resetSessions, server, signIn } from './app.helpers';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });

/** jsdom no aplica CSS: barra lateral e inferior están a la vez. */
const mainLinks = () =>
  screen
    .getAllByRole('navigation', { name: 'Principal' })
    .flatMap((nav) => within(nav).queryAllByRole('link'))
    .map((link) => link.getAttribute('href'));

describe('guardas', () => {
  it.each([
    ['/app/miembros', '/login', '?destino=%2Fapp%2Fmiembros'],
    ['/plataforma/plantillas', '/plataforma/login', '?destino=%2Fplataforma%2Fplantillas'],
  ])('%s sin sesión va a %s', async (path, pathname, search) => {
    const { router } = renderAt(path);
    await waitFor(() => expect(router.state.location.pathname).toBe(pathname));
    expect(router.state.location.search).toBe(search);
  });

  it('la sesión de un ámbito no abre el otro', async () => {
    signIn('owner');
    const { router } = renderAt('/plataforma');
    await waitFor(() => expect(router.state.location.pathname).toBe('/plataforma/login'));

    resetSessions();
    sessions.start('platform', platformToken());
    const other = renderAt('/app');
    await waitFor(() => expect(other.router.state.location.pathname).toBe('/login'));
  });

  it('una sesión vencida no redirige ni desmonta la pantalla', async () => {
    signIn('editor');
    const { router } = renderAt('/app/formularios');
    const title = await heading('Formularios');

    act(() => sessions.expire('org', sessions.getToken('org') ?? ''));

    expect(screen.getByRole('dialog', { name: 'Tu sesión venció' })).toBeInTheDocument();
    expect(title).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/app/formularios');
  });
});

describe('menú por rol', () => {
  it('owner ve API keys y ajustes en «Más»', async () => {
    signIn('owner');
    renderAt('/app');
    await heading('Inicio');
    expect(mainLinks()).toContain('/app/api-keys');
    await userEvent.click(screen.getByRole('button', { name: 'Más' }));
    const panel = screen.getByRole('dialog', { name: 'Más' });
    expect(within(panel).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Miembros',
      'API keys',
      'Ajustes',
    ]);
  });

  it('elegir en «Más» la pantalla actual devuelve el foco al botón', async () => {
    signIn('owner');
    renderAt('/app/miembros');
    await heading('Miembros');
    const more = screen.getByRole('button', { name: 'Más' });
    await userEvent.click(more);
    const panel = screen.getByRole('dialog', { name: 'Más' });
    await userEvent.click(within(panel).getByRole('link', { name: 'Miembros' }));
    await waitFor(() => expect(more).toHaveFocus());
  });

  it('un formulario sin sección abre sus versiones', async () => {
    signIn('viewer');
    const { router } = renderAt('/app/formularios/f1');
    await heading('Versiones');
    expect(router.state.location.pathname).toBe('/app/formularios/f1/versiones');
  });

  it.each(['editor', 'viewer'] as const)('%s no ve lo que es solo del owner', async (role) => {
    signIn(role);
    renderAt('/app');
    await heading('Inicio');
    expect(mainLinks()).toContain('/app/miembros');
    expect(mainLinks()).not.toContain('/app/api-keys');
    expect(mainLinks()).not.toContain('/app/ajustes');
  });

  it.each([
    ['editor', ['Editar', 'Versiones', 'Análisis', 'Respuestas', 'Compartir', 'Ajustes']],
    ['viewer', ['Versiones', 'Análisis', 'Respuestas', 'Compartir']],
  ] as const)('pestañas de un formulario para %s', async (role, labels) => {
    signIn(role);
    renderAt('/app/formularios/f1/versiones');
    await heading('Versiones');
    const tabs = screen.getByRole('navigation', { name: 'Secciones del formulario' });
    expect(within(tabs).getAllByRole('link').map((a) => a.textContent)).toEqual(labels);
    expect(within(tabs).getByRole('link', { name: 'Versiones' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it.each(['/app/api-keys', '/app/formularios/f1/editar', '/app/ajustes'])(
    'viewer en %s ve «No tienes permiso»',
    async (path) => {
      signIn('viewer');
      renderAt(path);
      expect(await heading('No tienes permiso')).toBeInTheDocument();
    },
  );
});

describe('cierre de sesión y caché', () => {
  it('cierra solo su ámbito, vacía la caché y va al login sin destino', async () => {
    signIn('owner');
    sessions.start('platform', platformToken());
    const { router, queryClient } = renderAt('/app/miembros');
    await heading('Miembros');
    queryClient.setQueryData(['secreto'], 1);
    const cancel = vi.spyOn(queryClient, 'cancelQueries');

    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }));

    await heading('Entrar');
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toBe('');
    expect(sessions.get('org').status).toBe('none');
    expect(sessions.get('platform').status).toBe('active');
    expect(cancel).toHaveBeenCalled();
    expect(queryClient.getQueryData(['secreto'])).toBeUndefined();
  });

  it('solo la vacía si cambia el usuario o la organización', async () => {
    signIn('editor');
    const { queryClient } = renderAt('/app');
    await heading('Inicio');
    queryClient.setQueryData(['dato'], 1);

    act(() => signIn('owner')); // mismo usuario y organización, token nuevo
    expect(queryClient.getQueryData(['dato'])).toBe(1);

    act(() => signIn('owner', 'u1', 'o2'));
    expect(queryClient.getQueryData(['dato'])).toBeUndefined();
  });
});

describe('estructura', () => {
  it('cambia el título y lleva el foco al contenido al navegar', async () => {
    signIn('owner');
    server.use(
      http.get('http://api.test/v1/templates', () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
    );
    const { router } = renderAt('/app');
    await heading('Inicio');
    expect(document.title).toBe('Inicio · FormMorph');

    await act(() => router.navigate('/app/plantillas'));
    await heading('Plantillas');
    expect(document.title).toBe('Plantillas · FormMorph');
    expect(screen.getByRole('main')).toHaveFocus();
  });

  it('tiene 404 y el formulario público no consulta /health', async () => {
    const health = vi.fn(() => HttpResponse.json({ status: 'ok', db: 'up' }));
    server.use(http.get(healthUrl(), health));
    const { router } = renderAt('/f/mi-formulario');
    await heading('Formulario');
    expect(screen.queryByRole('link', { name: 'Entrar' })).not.toBeInTheDocument();
    expect(health).not.toHaveBeenCalled();

    await act(() => router.navigate('/no-existe'));
    expect(await heading('Página no encontrada')).toBeInTheDocument();
  });
});

describe('indicador de /health', () => {
  it.each([
    ['En línea', () => HttpResponse.json({ status: 'ok', db: 'up' })],
    ['Base de datos caída', () => HttpResponse.json({ status: 'error', db: 'down' }, { status: 503 })],
    ['Sin conexión con el servidor', () => HttpResponse.error()],
  ])('%s', async (label, resolver) => {
    server.use(http.get(healthUrl(), resolver));
    signIn('viewer');
    renderAt('/app');
    expect(await screen.findByText(label)).toBeInTheDocument();
  });
});
