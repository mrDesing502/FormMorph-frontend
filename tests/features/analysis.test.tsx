import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FormDetail } from '@/api/forms';
import type { FormStats } from '@/lib/stats';
import { API } from '../api/helpers';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';
import { makeForm, makeVersion } from './forms.fixtures';

beforeAll(() => {
  installDomPolyfills();
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const published = makeForm({ status: 'published', currentVersion: 2 });
const url = `${API}/forms/${published.id}`;
const notFound = (code: string) =>
  HttpResponse.json({ error: { code, message: 'x' } }, { status: 404 });

const full: FormStats = {
  total: 8,
  trend: [{ bucket: '2026-03-02', count: 8 }],
  fields: { canal: { counts: { Web: 6, Local: 2 } } },
};

function open({
  form = published,
  stats = full,
  search = '',
}: { form?: FormDetail; stats?: FormStats; search?: string } = {}) {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get(url, () => HttpResponse.json(form)),
    http.get(`${url}/versions`, () => HttpResponse.json({ items: [], nextCursor: null })),
    http.get(`${url}/versions/:v`, ({ params }) =>
      Number(params.v) > form.currentVersion
        ? notFound('VERSION_NOT_FOUND')
        : HttpResponse.json(makeVersion({ version: Number(params.v) })),
    ),
    http.get(`${url}/stats`, ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      return Number(query.get('version')) > form.currentVersion
        ? notFound('VERSION_NOT_FOUND')
        : HttpResponse.json(stats);
    }),
  );
  signIn('viewer');
  const user = userEvent.setup();
  return { user, requests, ...renderAt(`/app/formularios/${published.id}/analisis${search}`) };
}

const total = () => screen.findByRole('heading', { name: 'Total de respuestas' });

describe('análisis', () => {
  it('pide la versión actual y por día si la URL no dice nada', async () => {
    const { requests } = open();
    await total();
    expect(Object.fromEntries(requests[0] ?? [])).toEqual({ version: '2', granularity: 'day' });
  });

  it('pasa los filtros de la URL a la consulta con la zona de Guatemala', async () => {
    const { requests } = open({
      search: '?version=1&desde=2026-03-01&hasta=2026-03-31&agrupar=semana',
    });
    await total();
    expect(Object.fromEntries(requests[0] ?? [])).toEqual({
      version: '1',
      from: '2026-03-01T06:00:00.000Z',
      to: '2026-04-01T05:59:59.999Z',
      granularity: 'week',
    });
  });

  it('un rango inválido no pide datos', async () => {
    const { requests } = open({ search: '?desde=2026-03-31&hasta=2026-03-01' });
    expect(await screen.findByText(/Corrige las fechas/)).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('suprimido no muestra total ni ceros', async () => {
    open({
      form: { ...published, anonymous: true },
      stats: { total: 0, trend: [], fields: {}, suppressed: true },
    });
    expect(await screen.findByText('Resultados protegidos')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Total de respuestas' })).not.toBeInTheDocument();
    expect(screen.queryByText('0')).not.toBeInTheDocument();
    expect(screen.queryByText('Aún no hay respuestas')).not.toBeInTheDocument();
  });

  it('en anónimo, una pregunta ausente está oculta y no vale 0', async () => {
    open({ form: { ...published, anonymous: true } });
    const card = await screen.findByRole('article', { name: '¿Nos recomiendas?' });
    expect(card).toHaveTextContent('Oculto por privacidad');
    expect(card).not.toHaveTextContent('0');
    // Las sensibles van en una nota, no como tarjetas.
    expect(screen.queryByRole('article', { name: 'Correo' })).not.toBeInTheDocument();
    expect(screen.getByText(/datos sensibles no se analizan.*Correo, Teléfono/)).toBeInTheDocument();
  });

  it('distingue sin respuestas de sin resultados', async () => {
    const empty = { total: 0, trend: [], fields: {} };
    const first = open({ form: { ...published, currentVersion: 1 }, stats: empty });
    expect(await screen.findByText('Aún no hay respuestas')).toBeInTheDocument();
    first.unmount();
    open({ stats: empty, search: '?desde=2026-03-01' });
    expect(await screen.findByText('Sin resultados con estos filtros')).toBeInTheDocument();
  });

  it('tras republicar no dice que el formulario no tiene respuestas', async () => {
    open({ stats: { total: 0, trend: [], fields: {} } });
    expect(await screen.findByText('La versión 2 aún no tiene respuestas')).toBeInTheDocument();
    expect(screen.getByText(/elige otra en el filtro «Versión»/)).toBeInTheDocument();
    expect(screen.queryByText('Aún no hay respuestas')).not.toBeInTheDocument();
  });

  it('ofrece volver a la actual si la versión no existe', async () => {
    const { user, router } = open({ search: '?version=9&agrupar=semana' });
    await user.click(await screen.findByRole('button', { name: 'Ver la versión actual' }));
    await total();
    await waitFor(() => expect(router.state.location.search).toBe('?agrupar=semana'));
  });

  it('sin publicar no pide estadísticas', async () => {
    const { requests } = open({ form: makeForm() });
    expect(await screen.findByText('Aún no está publicado')).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('avisa si el formulario no existe', async () => {
    server.use(http.get(url, () => notFound('NOT_FOUND')));
    signIn('viewer');
    renderAt(`/app/formularios/${published.id}/analisis`);
    expect(await screen.findByText('No encontramos este formulario')).toBeInTheDocument();
  });
});
