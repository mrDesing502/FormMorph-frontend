import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessions } from '@/lib/session';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';

installDomPolyfills();

const LINK = 'https://app.example/invites/secreto-123';
const member = (userId: string, name: string, role = 'editor') => ({
  userId,
  name,
  email: name && `${userId}@example.com`,
  role,
  createdAt: '2026-01-15T10:00:00.000Z',
});
const ana = member('u1', 'Ana', 'owner');
const beto = member('u2', 'Beto');
const fail = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'x' } }, { status });
const noContent = () => new HttpResponse(null, { status: 204 });

let current: ReturnType<typeof member>[] = [];

function api(members = [ana, beto]) {
  current = members;
  server.use(
    http.get('*/v1/members', () => HttpResponse.json({ items: current, nextCursor: null })),
  );
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

function open(role: 'owner' | 'editor' | 'viewer' = 'owner') {
  signIn(role);
  return { user: userEvent.setup(), ...renderAt('/app/miembros') };
}

type User = ReturnType<typeof userEvent.setup>;

async function confirmRemoval(user: User, trigger: string, action = 'Quitar de la organización') {
  await user.click(await screen.findByRole('button', { name: trigger }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: action }));
}

// El entorno de pruebas mide 1024 px: por defecto se ve la tabla.
const rows = async () => within(await screen.findByRole('table', { name: 'Miembros' }));

function bodyRow(list: Awaited<ReturnType<typeof rows>>, text: string) {
  const row = list.getByText(text).closest('tr');
  if (!row) throw new Error(`Sin fila para ${text}`);
  return within(row);
}

describe('lista de miembros', () => {
  it('muestra roles, marca tu fila y carga más', async () => {
    const cursors: (string | null)[] = [];
    server.use(
      http.get('*/v1/members', ({ request }) => {
        const cursor = new URL(request.url).searchParams.get('cursor');
        cursors.push(cursor);
        return HttpResponse.json(
          cursor
            ? { items: [member('u3', '', 'viewer')], nextCursor: null }
            : { items: [ana, beto], nextCursor: 'c1' },
        );
      }),
    );
    const { user } = open();
    const list = await rows();
    expect(bodyRow(list, 'Ana').getByText('Tú')).toBeInTheDocument();
    expect(bodyRow(list, 'Ana').getByText('Propietario')).toBeInTheDocument();
    expect(bodyRow(list, 'Beto').queryByText('Tú')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cargar más' }));
    expect(await list.findByText('Persona sin nombre')).toBeInTheDocument();
    expect(list.getByText('Lector')).toBeInTheDocument();
    expect(cursors).toEqual([null, 'c1']);
  });

  it.each(['editor', 'viewer'] as const)('%s ve la lista sin acciones', async (role) => {
    api();
    open(role);
    expect((await rows()).getByText('Beto')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Invitar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Quitar/ })).not.toBeInTheDocument();
  });

  it('en móvil usa tarjetas', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    api();
    open();
    const list = within(await screen.findByRole('list', { name: 'Miembros' }));
    expect(list.getAllByRole('listitem')).toHaveLength(2);
    expect(list.getByRole('button', { name: 'Quitar a Beto' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('muestra el vacío', async () => {
    api([]);
    open();
    expect(await screen.findByText('Todavía no hay miembros')).toBeInTheDocument();
  });

  it('un error permite reintentar', async () => {
    server.use(http.get('*/v1/members', () => fail(400, 'BAD_REQUEST')));
    const { user } = open();
    expect(await screen.findByText('No pudimos cargar los miembros')).toBeInTheDocument();
    api();
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect((await rows()).getByText('Beto')).toBeInTheDocument();
  });
});

describe('invitar', () => {
  it('muestra el link con su vencimiento y lo olvida al cerrar', async () => {
    api();
    const bodies: unknown[] = [];
    server.use(
      http.post('*/v1/members/invites', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(
          { url: LINK, expiresAt: '2026-01-18T16:00:00.000Z' },
          { status: 201 },
        );
      }),
    );
    const { user, queryClient, router } = open();
    await user.click(await screen.findByRole('button', { name: 'Invitar persona' }));
    await user.click(screen.getByRole('combobox', { name: 'Rol' }));
    await user.click(await screen.findByRole('option', { name: 'Editor' }));
    await user.click(screen.getByRole('button', { name: 'Crear link' }));
    expect(await screen.findByLabelText('Link de invitación')).toHaveValue(LINK);
    expect(screen.getByText(/Dura 72 horas: vence el 18 ene 2026/)).toBeInTheDocument();
    expect(screen.getByText(/no podrás volver a ver el link/)).toBeInTheDocument();
    expect(bodies).toEqual([{ role: 'editor' }]);

    const cached = () =>
      JSON.stringify([
        queryClient.getQueryCache().getAll().map((query) => query.state.data),
        queryClient.getMutationCache().getAll().map((mutation) => mutation.state),
        { ...sessionStorage },
        { ...localStorage },
        router.state.location,
      ]);
    expect(cached()).not.toContain('secreto-123');

    await user.click(screen.getByRole('button', { name: 'Listo' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByDisplayValue(LINK)).not.toBeInTheDocument();
    expect(cached()).not.toContain('secreto-123');
    await user.click(screen.getByRole('button', { name: 'Invitar persona' }));
    expect(screen.queryByLabelText('Link de invitación')).not.toBeInTheDocument();
  });

  it('un 403 se muestra en el diálogo', async () => {
    api();
    server.use(http.post('*/v1/members/invites', () => fail(403, 'FORBIDDEN')));
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Invitar persona' }));
    await user.click(screen.getByRole('button', { name: 'Crear link' }));
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument();
  });
});

describe('quitar', () => {
  it('confirma con el nombre, quita la fila y enfoca el aviso', async () => {
    api();
    const deleted: unknown[] = [];
    server.use(
      http.delete('*/v1/members/:userId', ({ params }) => {
        deleted.push(params.userId);
        current = [ana];
        return noContent();
      }),
    );
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Quitar a Beto' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('¿Quitar a Beto?');
    expect(dialog).toHaveTextContent('15 minutos');
    expect(dialog).toHaveTextContent('API keys');
    await user.click(within(dialog).getByRole('button', { name: 'Quitar de la organización' }));
    const notice = await screen.findByText('Quitaste a Beto.');
    await waitFor(() => expect(notice.closest('[tabindex="-1"]')).toHaveFocus());
    expect((await rows()).queryByText('Beto')).not.toBeInTheDocument();
    expect(deleted).toEqual(['u2']);
  });

  it('LAST_OWNER deja el diálogo abierto con su mensaje', async () => {
    api();
    server.use(http.delete('*/v1/members/:userId', () => fail(409, 'LAST_OWNER')));
    const { user } = open();
    await confirmRemoval(user, 'Quitarme de la organización', 'Salir de la organización');
    const dialog = screen.getByRole('alertdialog');
    expect(
      await within(dialog).findByText(
        'La organización necesita al menos una persona propietaria.',
      ),
    ).toBeInTheDocument();
    expect(sessions.get('org').status).toBe('active');
  });

  it('un 404 refresca la lista', async () => {
    api();
    server.use(
      http.delete('*/v1/members/:userId', () => {
        current = [ana];
        return fail(404, 'NOT_FOUND');
      }),
    );
    const { user } = open();
    await confirmRemoval(user, 'Quitar a Beto');
    expect(await screen.findByText(/Beto ya no estaba/)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect((await rows()).queryByText('Beto')).not.toBeInTheDocument();
  });

  it('quitarte cierra la sesión de organización', async () => {
    api([ana, member('u2', 'Beto', 'owner')]);
    server.use(http.delete('*/v1/members/:userId', noContent));
    const { user, router } = open();
    await user.click(await screen.findByRole('button', { name: 'Quitarme de la organización' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Se cerrará tu sesión');
    await user.click(within(dialog).getByRole('button', { name: 'Salir de la organización' }));
    await waitFor(() => expect(sessions.get('org').status).toBe('none'));
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/app/miembros'));
  });
});
