import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessions } from '@/lib/session';
import { platformToken } from '../api/helpers';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server } from '../routes/app.helpers';

installDomPolyfills();

const LINK = 'https://app.example/invites/secreto-owner';
type Status = 'pending' | 'active' | 'rejected' | 'suspended';

const org = (id: string, orgName: string, status: Status) => ({
  id,
  orgName,
  industry: 'Salud',
  contactName: 'Marta López',
  contactEmail: `${id}@example.com`,
  contactPhone: '+502 5555 0000',
  status,
  limits: { maxForms: 20, maxResponsesPerMonth: 5000 },
  createdAt: '2026-01-15T10:00:00.000Z',
});

const fail = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'x' } }, { status });

let current: ReturnType<typeof org>[] = [];
let queries: string[] = [];

function api(items = [org('a1', 'Clínica Norte', 'pending')]) {
  current = items;
  queries = [];
  server.use(
    http.get('*/v1/platform/orgs', ({ request }) => {
      const url = new URL(request.url);
      queries.push(url.search);
      const status = url.searchParams.get('status');
      return HttpResponse.json({
        items: current.filter((item) => !status || item.status === status),
        nextCursor: null,
      });
    }),
  );
}

const setStatus = (status: Status) => {
  current = current.map((item) => ({ ...item, status }));
  return current[0];
};

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
  vi.unstubAllGlobals();
});
afterAll(() => server.close());

function open(search = '') {
  sessions.start('platform', platformToken());
  return { user: userEvent.setup(), ...renderAt(`/plataforma/organizaciones${search}`) };
}

type User = ReturnType<typeof userEvent.setup>;

const select = async (user: User, name = 'Clínica Norte') =>
  user.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }));

const ficha = () => within(screen.getByRole('region', { name: 'Clínica Norte' }));

const press = (user: User, name: string) => user.click(screen.getByRole('button', { name }));

describe('lista y filtro', () => {
  it.each([
    ['', null, 'Todavía no hay organizaciones'],
    ['?estado=cualquiera', null, 'Todavía no hay organizaciones'],
    ['?estado=pending', 'pending', 'No hay solicitudes pendientes'],
    ['?estado=active', 'active', 'No hay organizaciones activas'],
    ['?estado=rejected', 'rejected', 'No hay solicitudes rechazadas'],
    ['?estado=suspended', 'suspended', 'No hay organizaciones suspendidas'],
  ])('«%s» pide ese estado y tiene su vacío', async (search, status, title) => {
    api([]);
    open(search);
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(new URLSearchParams(queries[0]).get('status')).toBe(status);
  });

  it('el filtro cambia la URL', async () => {
    api();
    const { user, router } = open();
    await user.click(await screen.findByRole('link', { name: 'Activas' }));
    expect(router.state.location.search).toBe('?estado=active');
    expect(await screen.findByText('No hay organizaciones activas')).toBeInTheDocument();
  });

  it('carga más por cursor', async () => {
    server.use(
      http.get('*/v1/platform/orgs', ({ request }) =>
        HttpResponse.json(
          new URL(request.url).searchParams.get('cursor') === 'c1'
            ? { items: [org('a2', 'Segunda', 'active')], nextCursor: null }
            : { items: [org('a1', 'Primera', 'active')], nextCursor: 'c1' },
        ),
      ),
    );
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByRole('button', { name: /^Segunda/ })).toBeInTheDocument();
  });

  it('un error permite reintentar', async () => {
    server.use(http.get('*/v1/platform/orgs', () => fail(400, 'BAD_REQUEST')));
    const { user } = open();
    expect(await screen.findByText('No pudimos cargar las organizaciones')).toBeInTheDocument();
    api();
    await press(user, 'Reintentar');
    expect(await screen.findByRole('button', { name: /^Clínica Norte/ })).toBeInTheDocument();
  });

  it.each([
    ['pending', ['Aprobar', 'Rechazar', 'Cambiar límites']],
    ['active', ['Crear link nuevo', 'Cambiar límites', 'Suspender']],
    ['suspended', ['Reactivar', 'Cambiar límites']],
    ['rejected', ['Cambiar límites']],
  ] as const)('en %s solo ofrece las acciones válidas', async (status, actions) => {
    api([org('a1', 'Clínica Norte', status)]);
    const { user } = open();
    await select(user);
    expect(ficha().getAllByRole('button').map((button) => button.textContent)).toEqual(actions);
  });

  it('en móvil la ficha reemplaza la lista y al volver enfoca la fila', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    api();
    const { user } = open();
    await select(user);
    expect(screen.queryByRole('list', { name: 'Organizaciones' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Clínica Norte' })).toHaveFocus();
    await press(user, 'Volver a la lista');
    expect(screen.getByRole('button', { name: /^Clínica Norte/ })).toHaveFocus();
  });
});

describe('aprobar y link del owner', () => {
  async function approve(user: User) {
    await select(user);
    await press(user, 'Aprobar');
    await press(user, 'Aprobar organización');
  }

  it('muestra el link fuera de la caché, aunque salga del filtro, y no se pierde sin querer', async () => {
    api();
    server.use(
      http.post('*/v1/platform/orgs/:id/approve', () => {
        setStatus('active');
        return HttpResponse.json({ ownerInviteUrl: LINK });
      }),
    );
    const { user, queryClient, router } = open('?estado=pending');
    await approve(user);
    expect(await screen.findByLabelText('Link para la persona propietaria')).toHaveValue(LINK);
    expect(await screen.findByText('No hay solicitudes pendientes')).toBeInTheDocument();

    const stored = () =>
      JSON.stringify([
        queryClient.getQueryCache().getAll().map((query) => query.state.data),
        queryClient.getMutationCache().getAll().map((mutation) => mutation.state),
        { ...sessionStorage },
        { ...localStorage },
        router.state.location,
      ]);
    expect(stored()).not.toContain('secreto-owner');

    await user.keyboard('{Escape}');
    expect(screen.getByText(/Todavía no cierres/)).toBeInTheDocument();
    await press(user, 'Cerrar');
    await router.navigate('/plataforma');
    expect(router.state.location.pathname).toBe('/plataforma/organizaciones');
    expect(screen.getByLabelText('Link para la persona propietaria')).toHaveValue(LINK);
    // Otro filtro es la misma ruta: tampoco debe perderse.
    await act(() => router.navigate('?estado=active'));
    expect(router.state.location.search).toBe('?estado=pending');
    expect(screen.getByLabelText('Link para la persona propietaria')).toHaveValue(LINK);

    await press(user, 'Ya lo copié');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.queryByDisplayValue(LINK)).not.toBeInTheDocument();
    const notice = screen.getByText('Aprobaste a Clínica Norte.');
    await waitFor(() => expect(notice.closest('[tabindex="-1"]')).toHaveFocus());
    expect(ficha().getByRole('button', { name: 'Crear link nuevo' })).toBeInTheDocument();
  });

  it.each([
    ['sin respuesta', () => HttpResponse.error()],
    ['con 500', () => fail(500, 'INTERNAL_ERROR')],
    ['ilegible', () => HttpResponse.text('<html>')],
  ])('%s avisa que no se sabe si se aprobó y no reintenta', async (_case, respond) => {
    api();
    let calls = 0;
    server.use(
      http.post('*/v1/platform/orgs/:id/approve', () => {
        calls += 1;
        setStatus('active');
        return respond();
      }),
    );
    const { user } = open('?estado=pending');
    await approve(user);
    expect(await screen.findByText(/No sabemos si se aprobó/)).toBeInTheDocument();
    expect(await screen.findByText('No hay solicitudes pendientes')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(calls).toBe(1);
  });

  it('INVALID_ORG_STATUS refresca la lista y enfoca el aviso', async () => {
    api();
    server.use(
      http.post('*/v1/platform/orgs/:id/approve', () => {
        setStatus('rejected');
        return fail(409, 'INVALID_ORG_STATUS');
      }),
    );
    const { user } = open();
    await approve(user);
    const notice = await screen.findByText(/Alguien cambió el estado/);
    await waitFor(() => expect(notice.closest('[tabindex="-1"]')).toHaveFocus());
    const list = within(screen.getByRole('list', { name: 'Organizaciones' }));
    expect(await list.findByText('Rechazada')).toBeInTheDocument();
  });

  it('OWNER_ALREADY_EXISTS lo explica', async () => {
    api([org('a1', 'Clínica Norte', 'active')]);
    server.use(
      http.post('*/v1/platform/orgs/:id/owner-invite', () => fail(409, 'OWNER_ALREADY_EXISTS')),
    );
    const { user } = open();
    await select(user);
    await press(user, 'Crear link nuevo');
    await press(user, 'Crear link');
    expect(await screen.findByText(/ya tiene una persona propietaria/)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('crea un link nuevo; Escape antes de crear cierra y devuelve el foco', async () => {
    api([org('a1', 'Clínica Norte', 'active')]);
    server.use(
      http.post('*/v1/platform/orgs/:id/owner-invite', () =>
        HttpResponse.json({ ownerInviteUrl: LINK }, { status: 201 }),
      ),
    );
    const { user } = open();
    await select(user);
    await press(user, 'Crear link nuevo');
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Crear link nuevo' })).toHaveFocus(),
    );
    await press(user, 'Crear link nuevo');
    await press(user, 'Crear link');
    expect(await screen.findByLabelText('Link para la persona propietaria')).toHaveValue(LINK);
  });
});

describe('rechazar', () => {
  it('exige motivo, conserva lo escrito ante un error y lo envía recortado', async () => {
    api();
    const bodies: unknown[] = [];
    server.use(
      http.post('*/v1/platform/orgs/:id/reject', async ({ request }) => {
        bodies.push(await request.json());
        if (bodies.length === 1) return fail(429, 'RATE_LIMITED');
        return HttpResponse.json({ ...setStatus('rejected'), rejectionReason: 'Datos falsos' });
      }),
    );
    const { user } = open();
    await select(user);
    await press(user, 'Rechazar');
    await press(user, 'Rechazar solicitud');
    expect(screen.getAllByText('Escribe el motivo, de 2 a 500 caracteres.')).not.toHaveLength(0);
    expect(bodies).toHaveLength(0);
    const field = screen.getByLabelText('Motivo del rechazo');
    await user.type(field, '  Datos falsos ');
    await press(user, 'Rechazar solicitud');
    expect(await screen.findByText(/Hiciste muchos intentos/)).toBeInTheDocument();
    expect(field).toHaveValue('  Datos falsos ');
    await press(user, 'Rechazar solicitud');
    expect(await screen.findByText(/Rechazaste la solicitud/)).toBeInTheDocument();
    expect(bodies.at(-1)).toEqual({ reason: 'Datos falsos' });
  });
});

describe('límites', () => {
  it('valida, envía solo lo cambiado y conserva lo escrito ante un error', async () => {
    api([org('a1', 'Clínica Norte', 'active')]);
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/v1/platform/orgs/:id/limits', async ({ request }) => {
        bodies.push(await request.json());
        if (bodies.length === 1) return fail(500, 'INTERNAL_ERROR');
        current = current.map((item) => ({
          ...item,
          limits: { ...item.limits, maxForms: 0 },
        }));
        return HttpResponse.json(current[0]);
      }),
    );
    const { user } = open();
    await select(user);
    await press(user, 'Cambiar límites');
    const forms = screen.getByLabelText('Formularios como máximo');
    const responses = screen.getByLabelText('Respuestas al mes como máximo');

    await press(user, 'Guardar límites');
    expect(screen.getByText('No cambiaste ningún límite.')).toBeInTheDocument();

    for (const bad of ['', '1.5', '-1', '1e3', '10001']) {
      await user.clear(forms);
      if (bad) await user.type(forms, bad);
      await press(user, 'Guardar límites');
      expect(forms).toHaveAttribute('aria-invalid', 'true');
    }
    await user.clear(responses);
    await user.type(responses, '10000001');
    await press(user, 'Guardar límites');
    expect(responses).toHaveAttribute('aria-invalid', 'true');
    expect(bodies).toHaveLength(0);

    await user.clear(forms);
    await user.type(forms, '0');
    await user.clear(responses);
    await user.type(responses, '5000');
    await press(user, 'Guardar límites');
    expect(await screen.findByText(/No sabemos si el cambio se guardó/)).toBeInTheDocument();
    expect(forms).toHaveValue('0');
    await press(user, 'Guardar límites');
    expect(await screen.findByText(/Guardaste los límites/)).toBeInTheDocument();
    expect(bodies).toEqual([{ maxForms: 0 }, { maxForms: 0 }]);
  });
});

describe('suspender y reactivar', () => {
  it('confirma la consecuencia, suspende y reactiva, e invalida panel y listas', async () => {
    api([org('a1', 'Clínica Norte', 'active')]);
    server.use(
      http.post('*/v1/platform/orgs/:id/suspend', () => HttpResponse.json(setStatus('suspended'))),
      http.post('*/v1/platform/orgs/:id/reactivate', () => HttpResponse.json(setStatus('active'))),
    );
    const { user, queryClient } = open('?estado=active');
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    await select(user);
    await press(user, 'Suspender');
    const dialog = screen.getByRole('alertdialog');
    expect(dialog).toHaveTextContent('no podrán iniciar sesión');
    expect(dialog).toHaveTextContent('15 minutos');
    await press(user, 'Suspender organización');
    const notice = await screen.findByText('Suspendiste a Clínica Norte.');
    await waitFor(() => expect(notice.closest('[tabindex="-1"]')).toHaveFocus());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['platform', 'orgs'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['platform', 'stats'] });

    await press(user, 'Reactivar');
    const second = await screen.findByText('Reactivaste a Clínica Norte.');
    await waitFor(() => expect(second.closest('[tabindex="-1"]')).toHaveFocus());
  });

  it.each(['éxito', 'conflicto'])(
    'una respuesta tardía (%s) de otra organización no cierra el link abierto',
    async (outcome) => {
      api([org('a1', 'Clínica Norte', 'suspended'), org('b2', 'Agencia Sur', 'active')]);
      let answer = () => {};
      const wait = new Promise<void>((resolve) => (answer = resolve));
      server.use(
        http.post('*/v1/platform/orgs/:id/reactivate', async () => {
          await wait;
          return outcome === 'éxito'
            ? HttpResponse.json(org('a1', 'Clínica Norte', 'active'))
            : fail(409, 'INVALID_ORG_STATUS');
        }),
        http.post('*/v1/platform/orgs/:id/owner-invite', () =>
          HttpResponse.json({ ownerInviteUrl: LINK }, { status: 201 }),
        ),
      );
      const { user } = open();
      await select(user);
      await press(user, 'Reactivar');
      await select(user, 'Agencia Sur');
      await press(user, 'Crear link nuevo');
      await press(user, 'Crear link');
      await screen.findByLabelText('Link para la persona propietaria');
      answer();
      await screen.findByText(/Reactivaste a Clínica Norte|Alguien cambió el estado/);
      expect(screen.getByLabelText('Link para la persona propietaria')).toHaveValue(LINK);
      await press(user, 'Ya lo copié');
      expect(screen.getByRole('region', { name: 'Agencia Sur' })).toBeInTheDocument();
    },
  );

  it('un 409 al suspender cierra y avisa; otro error deja el diálogo', async () => {
    api([org('a1', 'Clínica Norte', 'active')]);
    let calls = 0;
    server.use(
      http.post('*/v1/platform/orgs/:id/suspend', () => {
        calls += 1;
        return calls === 1 ? fail(403, 'FORBIDDEN') : fail(409, 'INVALID_ORG_STATUS');
      }),
    );
    const { user } = open();
    await select(user);
    await press(user, 'Suspender');
    await press(user, 'Suspender organización');
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument();
    await press(user, 'Suspender organización');
    expect(await screen.findByText(/Alguien cambió el estado/)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});
