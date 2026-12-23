import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { orgKeys } from '@/api/query-keys';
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

const apiError = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'server text' } }, { status });

async function open(retentionDays: number | null, role: 'owner' | 'editor' | 'viewer' = 'owner') {
  const patches: unknown[] = [];
  server.use(
    http.get(`${API}/org`, () =>
      HttpResponse.json({
        id: 'o1',
        orgName: 'Clínica Sol',
        industry: 'Salud',
        limits: { maxForms: 20, maxResponsesPerMonth: 5000 },
        retentionDays,
      }),
    ),
    http.patch(`${API}/org/settings`, async ({ request }) => {
      const body = (await request.json()) as { retentionDays: number | null };
      patches.push(body);
      return HttpResponse.json(body);
    }),
  );
  signIn(role);
  const view = renderAt('/app/ajustes');
  await screen.findByText('Clínica Sol');
  return { patches, user: userEvent.setup(), ...view };
}

const toggle = () => screen.getByLabelText('Borrar las respuestas antiguas');
const days = () => screen.getByLabelText('Días que se conservan');
const save = () => screen.getByRole('button', { name: 'Guardar retención' });

describe('ajustes de la organización', () => {
  it.each(['editor', 'viewer'] as const)('%s ve todo en solo lectura', async (role) => {
    await open(30, role);
    expect(screen.getByText('Salud')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getByText('Se borran después de 30 días')).toBeInTheDocument();
    expect(screen.getByText(/equipo de FormMorph/)).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guardar|Borrar/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Derecho al olvido')).not.toBeInTheDocument();
  });

  it('muestra el error al cargar', async () => {
    server.use(http.get(`${API}/org`, () => apiError(403, 'FORBIDDEN')));
    signIn('viewer');
    renderAt('/app/ajustes');
    expect(await screen.findByText('No tienes permiso para hacer esto.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('activar pide confirmación y actualiza la caché', async () => {
    const { patches, user, queryClient } = await open(null);
    await user.click(toggle());
    await user.type(days(), '90');
    await user.click(save());
    let dialog = screen.getByRole('alertdialog', { name: '¿Activar el borrado automático?' });
    expect(dialog).toHaveTextContent('más de 90 días, también las que ya tienes');
    expect(dialog).toHaveTextContent('No se puede deshacer');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(patches).toEqual([]);
    expect(days()).toHaveValue('90');

    await user.click(save());
    dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Activar borrado' }));
    expect(await screen.findByText('Se borran después de 90 días')).toBeInTheDocument();
    expect(patches).toEqual([{ retentionDays: 90 }]);
    expect(queryClient.getQueryData(orgKeys.detail())).toMatchObject({ retentionDays: 90 });
    await waitFor(() =>
      expect(screen.getByText('Cambios guardados.').closest('[tabindex]')).toHaveFocus(),
    );
  });

  it('acortar pide confirmación, también con Enter', async () => {
    const { patches, user } = await open(90);
    await user.clear(days());
    await user.type(days(), '30{Enter}');
    const dialog = screen.getByRole('alertdialog', { name: '¿Acortar el plazo?' });
    expect(patches).toEqual([]);
    await user.click(within(dialog).getByRole('button', { name: 'Acortar plazo' }));
    expect(await screen.findByText('Cambios guardados.')).toBeInTheDocument();
    expect(patches).toEqual([{ retentionDays: 30 }]);
  });

  it('alargar y desactivar se guardan sin confirmación', async () => {
    const { patches, user } = await open(30);
    await user.clear(days());
    await user.type(days(), '60');
    await user.click(save());
    expect(await screen.findByText('Se borran después de 60 días')).toBeInTheDocument();
    await user.click(toggle());
    await user.click(save());
    expect(await screen.findByText('Sin borrado automático')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(patches).toEqual([{ retentionDays: 60 }, { retentionDays: null }]);
  });

  it.each(['', '0', '3651', '1.5', 'abc'])('no envía el plazo «%s»', async (text) => {
    const { patches, user } = await open(30);
    await user.clear(days());
    if (text) await user.type(days(), text);
    await user.click(save());
    expect(screen.getAllByText(/entre 1 y 3650/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it('un error no borra lo escrito', async () => {
    const { user } = await open(30);
    server.use(http.patch(`${API}/org/settings`, () => apiError(500, 'INTERNAL_ERROR')));
    await user.clear(days());
    await user.type(days(), '60');
    await user.click(save());
    expect(await screen.findByText(/Lo que escribiste sigue aquí/)).toBeInTheDocument();
    expect(days()).toHaveValue('60');

    await user.clear(days());
    await user.type(days(), '7');
    await user.click(save());
    const dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Acortar plazo' }));
    expect(await within(dialog).findByText(/problema de nuestro lado/)).toBeInTheDocument();
    expect(days()).toHaveValue('7');
  });

  it('pide confirmar antes de salir con cambios sin guardar', async () => {
    const { user, router } = await open(30);
    await user.type(days(), '0');
    void router.navigate('/app/formularios');
    const dialog = await screen.findByRole('dialog', { name: 'Tienes cambios sin guardar' });
    await user.click(within(dialog).getByRole('button', { name: 'Seguir editando' }));
    expect(router.state.location.pathname).toBe('/app/ajustes');
    expect(days()).toHaveValue('300');
  });
});
