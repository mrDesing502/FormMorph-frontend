import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';

const SECRET = `fm_${'S'.repeat(43)}`;
const makeKey = (over: object = {}) => ({
  id: 'k1',
  name: 'Reportes',
  prefix: 'fm_abcdefgh',
  scopes: ['stats:read'],
  createdBy: 'u1',
  createdAt: '2026-01-15T10:00:00.000Z',
  lastUsedAt: null,
  revokedAt: null,
  ...over,
});
const page = (items: unknown[], nextCursor: string | null = null) =>
  HttpResponse.json({ items, nextCursor });
const fail = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'x' } }, { status });
const created = () =>
  HttpResponse.json(
    { id: 'k2', key: SECRET, prefix: 'fm_SSSSSSSS', name: 'Bot', scopes: [], createdAt: '' },
    { status: 201 },
  );

installDomPolyfills();
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

function open(items: unknown[] = []) {
  server.use(http.get('*/v1/api-keys', () => page(items)));
  return start();
}

function start() {
  signIn('owner');
  return { user: userEvent.setup(), ...renderAt('/app/api-keys') };
}

type User = ReturnType<typeof userEvent.setup>;

async function fillAndSend(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Crear clave' }));
  const dialog = within(await screen.findByRole('dialog'));
  await user.type(dialog.getByLabelText('Nombre'), '  Bot ');
  await user.click(dialog.getByRole('checkbox', { name: 'Leer respuestas' }));
  await user.click(dialog.getByRole('button', { name: 'Crear clave' }));
}

describe('lista de claves', () => {
  it('muestra permisos, uso y revocadas sin acción, y carga más', async () => {
    server.use(
      http.get('*/v1/api-keys', ({ request }) =>
        new URL(request.url).searchParams.get('cursor')
          ? page([
              makeKey({
                id: 'k2',
                name: 'Vieja',
                revokedAt: '2026-02-01T10:00:00.000Z',
                lastUsedAt: '2026-01-20T10:00:00.000Z',
              }),
            ])
          : page([makeKey()], 'c1'),
      ),
    );
    const { user } = start();
    expect(await screen.findByRole('heading', { name: 'Reportes' })).toBeInTheDocument();
    expect(screen.getByText(/Nunca usada/)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Permisos de Reportes' })).toHaveTextContent(
      'Ver estadísticas',
    );
    await user.click(screen.getByRole('button', { name: 'Cargar más' }));
    const title = await screen.findByRole('heading', { name: 'Vieja' });
    const old = title.closest('li') as HTMLLIElement;
    expect(within(old).getByText('Revocada')).toBeInTheDocument();
    expect(within(old).getByText(/Último uso/)).toBeInTheDocument();
    expect(within(old).queryByRole('button')).not.toBeInTheDocument();
  });

  it('vacío', async () => {
    open();
    expect(await screen.findByText('Todavía no hay claves')).toBeInTheDocument();
  });

  it('error con reintento', async () => {
    server.use(http.get('*/v1/api-keys', () => fail(403, 'FORBIDDEN')));
    const { user } = start();
    expect(await screen.findByText('No pudimos cargar las claves')).toBeInTheDocument();
    server.use(http.get('*/v1/api-keys', () => page([makeKey()])));
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('heading', { name: 'Reportes' })).toBeInTheDocument();
  });
});

describe('crear una clave', () => {
  it('empieza sin permisos y valida antes de enviar', async () => {
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Crear clave' }));
    const dialog = within(await screen.findByRole('dialog'));
    for (const box of dialog.getAllByRole('checkbox')) expect(box).not.toBeChecked();
    await user.click(dialog.getByRole('button', { name: 'Crear clave' }));
    expect(await dialog.findByRole('link', { name: 'Ponle un nombre a la clave.' })).toBeVisible();
    expect(dialog.getByRole('link', { name: 'Elige al menos un permiso.' })).toBeVisible();
  });

  it('muestra la clave una vez, no se cierra sin confirmar y no queda en ningún lado', async () => {
    let body: unknown;
    server.use(
      http.post('*/v1/api-keys', async ({ request }) => {
        body = await request.json();
        return created();
      }),
    );
    const { user, queryClient, router } = open();
    await fillAndSend(user);
    expect(await screen.findByDisplayValue(SECRET)).toHaveFocus();
    expect(body).toEqual({ name: 'Bot', scopes: ['responses:read'] });

    await user.keyboard('{Escape}');
    expect(screen.getByRole('alert')).toHaveTextContent('Todavía no cierres');
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.click(document.querySelector('.bg-overlay') as Element);
    await router.navigate('/app/formularios');
    expect(router.state.location.pathname).toBe('/app/api-keys');
    expect(screen.getByDisplayValue(SECRET)).toBeInTheDocument();

    const cached = () =>
      JSON.stringify([
        queryClient.getQueryCache().getAll().map((query) => query.state.data),
        queryClient.getMutationCache().getAll().map((mutation) => mutation.state),
        { ...localStorage },
        { ...sessionStorage },
      ]);
    expect(cached()).not.toContain(SECRET);

    await user.click(screen.getByRole('button', { name: 'Ya la guardé' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByDisplayValue(SECRET)).not.toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(cached()).not.toContain(SECRET);
    expect(screen.getByRole('button', { name: 'Crear clave' })).toHaveFocus();
  });

  it('con 20 activas lo explica con texto de claves', async () => {
    server.use(http.post('*/v1/api-keys', () => fail(403, 'LIMIT_REACHED')));
    const { user } = open();
    await fillAndSend(user);
    expect(await screen.findByText(/Ya tienes 20 claves activas/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre')).toHaveValue('  Bot ');
  });

  it('si falla la red avisa que pudo crearse y refresca la lista', async () => {
    let lists = 0;
    server.use(
      http.get('*/v1/api-keys', () => page(lists++ === 0 ? [] : [makeKey({ name: 'Bot' })])),
      http.post('*/v1/api-keys', () => HttpResponse.error()),
    );
    const { user } = start();
    await fillAndSend(user);
    expect(await screen.findByText(/No supimos si la clave «Bot» se creó/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('heading', { name: 'Bot' })).toBeInTheDocument();
  });
});

describe('revocar', () => {
  it('nombra la clave, revoca y deja el foco en ella', async () => {
    let revoked = false;
    server.use(
      http.get('*/v1/api-keys', () =>
        page([makeKey(revoked ? { revokedAt: '2026-02-01T10:00:00.000Z' } : {})]),
      ),
      http.delete('*/v1/api-keys/k1', () => {
        revoked = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = start();
    await user.click(await screen.findByRole('button', { name: 'Revocar la clave Reportes' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(dialog.getByText('¿Revocar la clave «Reportes»?')).toBeInTheDocument();
    expect(dialog.getByText(/dejará de funcionar.*No se puede deshacer/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Revocar clave' }));
    expect(await screen.findByText('Revocada')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Reportes' })).toHaveFocus());
    expect(screen.queryByRole('button', { name: /Revocar la clave/ })).not.toBeInTheDocument();
  });

  it('si falla, el diálogo sigue abierto con el motivo', async () => {
    server.use(http.delete('*/v1/api-keys/k1', () => fail(403, 'FORBIDDEN')));
    const { user } = open([makeKey()]);
    await user.click(await screen.findByRole('button', { name: 'Revocar la clave Reportes' }));
    await user.click(await screen.findByRole('button', { name: 'Revocar clave' }));
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument();
  });
});

describe('guía de conexión', () => {
  it('usa la dirección de /mcp y un marcador en vez de una clave', async () => {
    open([makeKey()]);
    const url = new URL('/mcp', import.meta.env.VITE_API_URL as string).href;
    expect(await screen.findByLabelText('Dirección del servidor MCP')).toHaveValue(url);
    const command = screen.getByLabelText<HTMLTextAreaElement>('Claude Code (en la terminal)');
    expect(command.value).toContain(`claude mcp add --transport http formmorph ${url}`);
    expect(command.value).toContain('--header "Authorization: Bearer TU_API_KEY"');
    const json = screen.getByLabelText<HTMLTextAreaElement>('Otros programas (archivo JSON)');
    expect(JSON.parse(json.value)).toEqual({
      mcpServers: {
        formmorph: { type: 'http', url, headers: { Authorization: 'Bearer TU_API_KEY' } },
      },
    });
    expect(screen.getByText('create_form, publish_version')).toBeInTheDocument();
  });
});
