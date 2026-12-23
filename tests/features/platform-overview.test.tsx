import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { platformKeys } from '@/api/query-keys';
import { sessions } from '@/lib/session';
import { platformToken } from '../api/helpers';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server } from '../routes/app.helpers';

installDomPolyfills();

const days = (count: number) =>
  Array.from({ length: 30 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 10, 23 + i)).toISOString().slice(0, 10),
    count: i === 29 ? count : 0,
  }));

const stats = {
  orgsByStatus: { pending: 2, active: 7, rejected: 1, suspended: 3 },
  responsesPerDay: days(41),
  inactiveOrgs: [
    { id: 'i0', name: 'Clínica Norte', lastResponseAt: null },
    { id: 'i1', name: 'Agencia Sur', lastResponseAt: '2026-10-15T18:00:00.000Z' },
  ],
  nearLimit: [
    { id: 'n1', name: 'Recursos Uno', used: 130, limit: 100, ratio: 1.3 },
    { id: 'n2', name: 'Recursos Dos', used: 85, limit: 100, ratio: 0.85 },
  ],
};

const empty = {
  orgsByStatus: { pending: 0, active: 0, rejected: 0, suspended: 0 },
  responsesPerDay: days(0),
  inactiveOrgs: [],
  nearLimit: [],
};

const forbidden = () =>
  HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'x' } }, { status: 403 });
const reply = (body: object) =>
  server.use(http.get('*/v1/platform/stats', () => HttpResponse.json(body)));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

function open() {
  sessions.start('platform', platformToken());
  return { user: userEvent.setup(), ...renderAt('/plataforma') };
}

const region = async (name: RegExp) => within(await screen.findByRole('region', { name }));

describe('panel de plataforma', () => {
  it('muestra carga y luego estados, respuestas y listas', async () => {
    reply(stats);
    open();
    expect(await screen.findByText('Cargando panel…')).toBeInTheDocument();

    const orgs = await region(/^Organizaciones$/);
    for (const [name, status] of [
      [/Pendientes.*2.*Por revisar/, 'pending'],
      [/Activas.*7/, 'active'],
      [/Suspendidas.*3/, 'suspended'],
      [/Rechazadas.*1/, 'rejected'],
    ] as const) {
      expect(orgs.getByRole('link', { name })).toHaveAttribute(
        'href',
        `/plataforma/organizaciones?estado=${status}`,
      );
    }

    const responses = await region(/Respuestas de los últimos/);
    expect(responses.getByText('41')).toBeInTheDocument();
    expect(await responses.findByText(/6:00 p\. m\. de Guatemala/)).toBeInTheDocument();

    const near = await region(/Cerca del límite/);
    expect(near.getByText(/130 de 100 respuestas este mes \(130 %\)/)).toBeInTheDocument();
    expect(near.getByText('Pasó el límite')).toBeInTheDocument();
    expect(near.getByText(/85 de 100/)).toBeInTheDocument();

    const inactive = await region(/Inactivas/);
    expect(inactive.getByText('Nunca ha recibido respuestas')).toBeInTheDocument();
    expect(inactive.getByText(/Última respuesta: 15 oct 2026/)).toBeInTheDocument();
  });

  it('no destaca las pendientes si no hay y cada lista tiene su vacío', async () => {
    reply({ ...empty, orgsByStatus: { ...empty.orgsByStatus, active: 1 } });
    open();
    expect(await screen.findByText('Ninguna organización está cerca de su límite.')).toBeVisible();
    expect(screen.getByText('Todas las organizaciones activas recibieron respuestas.')).toBeVisible();
    expect(screen.getByText(/Ninguna organización ha recibido/)).toBeVisible();
    expect(screen.queryByText('Por revisar')).not.toBeInTheDocument();
  });

  it('sin organizaciones muestra el estado vacío', async () => {
    reply(empty);
    open();
    expect(await screen.findByText('Aún no hay organizaciones')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /Inactivas/ })).not.toBeInTheDocument();
  });

  it('muestra unas pocas y permite ver todas', async () => {
    reply({
      ...stats,
      inactiveOrgs: Array.from({ length: 8 }, (_, i) => ({
        id: `i${i}`,
        name: `Org ${i + 1}`,
        lastResponseAt: null,
      })),
    });
    const { user } = open();
    const inactive = await region(/Inactivas/);
    expect(inactive.getAllByRole('listitem')).toHaveLength(5);
    await user.click(inactive.getByRole('button', { name: /Ver todas \(8\)/ }));
    expect(inactive.getAllByRole('listitem')).toHaveLength(8);
    await user.click(inactive.getByRole('button', { name: /Ver menos/ }));
    expect(inactive.getAllByRole('listitem')).toHaveLength(5);
  });

  it('avisa el error y permite reintentar', async () => {
    server.use(http.get('*/v1/platform/stats', forbidden));
    const { user } = open();
    expect(await screen.findByText('No pudimos cargar el panel')).toBeInTheDocument();
    reply(stats);
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Clínica Norte')).toBeInTheDocument();
  });

  it('conserva los datos si falla una actualización', async () => {
    reply(stats);
    const { queryClient } = open();
    await screen.findByText('Clínica Norte');
    server.use(http.get('*/v1/platform/stats', forbidden));
    await queryClient.refetchQueries({ queryKey: platformKeys.stats() });
    await waitFor(() =>
      expect(screen.getByText(/No pudimos actualizar el panel/)).toBeInTheDocument(),
    );
    expect(screen.getByText('Clínica Norte')).toBeInTheDocument();
  });
});
