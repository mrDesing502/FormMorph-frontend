import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { responseKeys, segmentKeys, statsKeys } from '@/api/query-keys';
import { API } from '../api/helpers';
import '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const cachedKeys = [responseKeys.detail('r1'), statsKeys.form('f1'), segmentKeys.lists()];

async function open(reply: () => Response = () => HttpResponse.json({ deleted: 3 })) {
  const bodies: unknown[] = [];
  server.use(
    http.get(`${API}/org`, () =>
      HttpResponse.json({
        id: 'o1',
        orgName: 'Clínica Sol',
        industry: 'Salud',
        limits: { maxForms: 20, maxResponsesPerMonth: 5000 },
        retentionDays: null,
      }),
    ),
    http.post(`${API}/responses/erase`, async ({ request }) => {
      bodies.push(await request.json());
      return reply();
    }),
  );
  signIn('owner');
  const view = renderAt('/app/ajustes');
  await screen.findByText('Derecho al olvido');
  for (const key of cachedKeys) view.queryClient.setQueryData(key, { viejo: true });
  return { bodies, user: userEvent.setup(), ...view };
}

type User = ReturnType<typeof userEvent.setup>;

const email = () => screen.getByLabelText('Correo de la persona');
const start = () => screen.getByRole('button', { name: 'Borrar respuestas' });
const dialog = () => screen.getByRole('dialog', { name: /Borrar las respuestas/ });
const confirmButton = () => within(dialog()).getByRole('button', { name: 'Borrar respuestas' });

async function ask(user: User, value = 'Ana@Correo.com', repeated = 'ana@correo.com') {
  await user.type(email(), value);
  await user.click(start());
  await user.type(within(dialog()).getByLabelText('Repite el correo'), repeated);
}

type View = Awaited<ReturnType<typeof open>>;
const cached = ({ queryClient }: View) =>
  cachedKeys.filter((key) => queryClient.getQueryData(key) !== undefined);

/** Todo lo que guarda TanStack Query, en texto. */
const cacheDump = ({ queryClient }: View) =>
  JSON.stringify([
    queryClient
      .getQueryCache()
      .getAll()
      .map((query) => [query.queryKey, query.state.data]),
    queryClient
      .getMutationCache()
      .getAll()
      .map((mutation) => mutation.state.variables),
  ]).toLowerCase();

describe('derecho al olvido', () => {
  it('no deja confirmar si no coincide', async () => {
    const view = await open();
    await ask(view.user, 'ana@correo.com', 'ana@correo.co');
    expect(confirmButton()).toBeDisabled();
    await view.user.keyboard('{Enter}');
    expect(view.bodies).toEqual([]);
  });

  it('coincide tras normalizar, borra, limpia caché y campo', async () => {
    const view = await open();
    await ask(view.user);
    await view.user.click(confirmButton());
    const done = await screen.findByText('Se borraron 3 respuestas.');
    await waitFor(() => expect(done.closest('[tabindex]')).toHaveFocus());
    expect(view.bodies).toEqual([{ email: 'Ana@Correo.com' }]);
    expect(email()).toHaveValue('');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(cached(view)).toEqual([]);
    expect(cacheDump(view)).not.toContain('ana@correo.com');
    expect(view.router.state.location.search).toBe('');
    expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain('correo');
  });

  it('un teléfono de 8 dígitos coincide con el mismo con 502', async () => {
    const view = await open(() => HttpResponse.json({ deleted: 1 }));
    await view.user.click(screen.getByLabelText('teléfono'));
    await view.user.type(screen.getByLabelText('Teléfono de la persona'), '5555-1234');
    await view.user.click(start());
    await view.user.type(within(dialog()).getByLabelText('Repite el teléfono'), '+502 5555 1234');
    await view.user.click(confirmButton());
    expect(await screen.findByText('Se borró 1 respuesta.')).toBeInTheDocument();
    expect(view.bodies).toEqual([{ phone: '5555-1234' }]);
  });

  it.each([
    ['correo', 'ana', /correo completo/],
    ['teléfono', '12-34', /al menos 8 dígitos/],
    ['teléfono', 'ana 55551234', /al menos 8 dígitos/],
  ])('no abre el diálogo con un %s inválido: %s', async (kind, value, message) => {
    const view = await open();
    await view.user.click(screen.getByLabelText(kind));
    await view.user.type(screen.getByLabelText(/de la persona/), value);
    await view.user.click(start());
    expect(screen.getAllByText(message).length).toBeGreaterThan(0);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('con 0 dice que no encontró nada y qué revisar', async () => {
    const view = await open(() => HttpResponse.json({ deleted: 0 }));
    await ask(view.user);
    await view.user.click(confirmButton());
    expect(
      await screen.findByText('No se encontraron respuestas con ese dato'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Revisa que esté bien escrito/)).toBeInTheDocument();
  });

  it('un 403 se explica y no borra lo escrito', async () => {
    const view = await open(() =>
      HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'x' } }, { status: 403 }),
    );
    await ask(view.user);
    await view.user.click(confirmButton());
    expect(
      await within(dialog()).findByText('No tienes permiso para hacer esto.'),
    ).toBeInTheDocument();
    expect(email()).toHaveValue('Ana@Correo.com');
    expect(cached(view)).toHaveLength(3);
  });

  it('si falla la red dice que no se sabe y deja repetir', async () => {
    let fail = true;
    const view = await open(() =>
      fail ? HttpResponse.error() : HttpResponse.json({ deleted: 2 }),
    );
    await ask(view.user);
    await view.user.click(confirmButton());
    expect(await screen.findByText(/No sabemos si el borrado se completó/)).toBeInTheDocument();
    expect(view.bodies).toHaveLength(1);
    expect(cached(view)).toEqual([]);
    expect(within(dialog()).getByLabelText('Repite el correo')).toHaveValue('ana@correo.com');
    expect(cacheDump(view)).not.toContain('ana@correo.com');
    fail = false;
    await view.user.click(confirmButton());
    expect(await screen.findByText('Se borraron 2 respuestas.')).toBeInTheDocument();
  });
});
