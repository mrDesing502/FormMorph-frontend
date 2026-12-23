import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { last30Days } from '@/features/home/last-30-days';
import { API } from '../api/helpers';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';
import { makeForm } from './forms.fixtures';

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

type Role = 'owner' | 'editor' | 'viewer';

const published = (n: number, overrides: Record<string, unknown> = {}) =>
  makeForm({
    id: `f${n}`,
    title: `Encuesta ${n}`,
    status: 'published',
    currentVersion: 1,
    ...overrides,
  });

const stats = (total: number) => ({
  total,
  trend: total ? [{ bucket: new Date().toISOString().slice(0, 10), count: total }] : [],
  fields: {},
});

function mockForms(items: unknown[], nextCursor: string | null = null) {
  server.use(http.get(`${API}/forms`, () => HttpResponse.json({ items, nextCursor })));
}

/** Devuelve las URL pedidas. `reply` decide la respuesta según el formulario. */
function mockStats(reply: (id: string) => Response = () => HttpResponse.json(stats(7))) {
  const requests: URL[] = [];
  server.use(
    http.get(`${API}/forms/:id/stats`, ({ params, request }) => {
      requests.push(new URL(request.url));
      return reply(String(params['id']));
    }),
  );
  return requests;
}

function open(role: Role = 'editor') {
  signIn(role);
  return { user: userEvent.setup(), ...renderAt('/app') };
}

const hrefs = () =>
  within(screen.getByRole('main'))
    .queryAllByRole('link')
    .map((link) => link.getAttribute('href'));

describe('inicio', () => {
  it('sin formularios invita a crear desde plantilla o en blanco', async () => {
    mockForms([]);
    open();
    expect(await screen.findByText('Todavía no hay formularios')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Usar una plantilla' })).toHaveAttribute(
      'href',
      '/app/plantillas',
    );
    expect(screen.getByRole('link', { name: 'Crear en blanco' })).toHaveAttribute(
      'href',
      '/app/formularios',
    );
  });

  it('viewer sin formularios ve el texto sin acciones', async () => {
    mockForms([]);
    open('viewer');
    expect(await screen.findByText(/permiso de edición/)).toBeInTheDocument();
    expect(hrefs()).toEqual([]);
  });

  it('sin publicados guía a publicar y no pide estadísticas', async () => {
    mockForms([makeForm({ id: 'd1', title: 'Borrador de clínica' })], 'mas');
    const requests = mockStats();
    open();
    expect(
      await screen.findByText('Ninguno de los más recientes está publicado'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Continuar el borrador' })).toHaveAttribute(
      'href',
      '/app/formularios/d1/editar',
    );
    expect(screen.getByText(/Conteo de los 1 más recientes/)).toBeInTheDocument();
    expect(requests).toHaveLength(0);
  });

  it('viewer no ve cómo crear ni publicar', async () => {
    mockForms([makeForm({ id: 'd1' })]);
    open('viewer');
    expect(await screen.findByText('Todavía no hay formularios publicados')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Continuar el borrador' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Crear formulario' })).not.toBeInTheDocument();
    expect(hrefs()).toContain('/app/segmentos');
  });

  it('en un anónimo suprimido dice «oculto» y nunca 0', async () => {
    mockForms([published(1, { anonymous: true })]);
    mockStats(() => HttpResponse.json({ ...stats(0), suppressed: true }));
    open();
    expect(await screen.findByText('Resultados protegidos')).toBeInTheDocument();
    const recent = screen.getByRole('region', { name: 'Formularios recientes' });
    expect(await within(recent).findByText('Oculto por privacidad')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByText('0')).not.toBeInTheDocument();
  });

  it('pide como máximo 4 estadísticas, con 30 días y sin repetir', async () => {
    mockForms([1, 2, 3, 4, 5, 6].map((n) => published(n)));
    const requests = mockStats();
    open();
    const recent = await screen.findByRole('region', { name: 'Formularios recientes' });
    await waitFor(() => expect(within(recent).getAllByText('7')).toHaveLength(4));
    expect(requests.map((url) => url.pathname.split('/').at(-2)).sort()).toEqual([
      'f1',
      'f2',
      'f3',
      'f4',
    ]);
    const { params } = last30Days();
    expect(requests[0]?.searchParams.get('from')).toBe(params.from);
    expect(requests[0]?.searchParams.get('to')).toBe(params.to);
  });

  it('el selector cambia la tendencia y su enlace', async () => {
    mockForms([published(1), published(2)]);
    mockStats();
    const { user } = open();
    await user.click(await screen.findByRole('combobox', { name: 'Formulario' }));
    await user.click(screen.getByRole('option', { name: 'Encuesta 2' }));
    expect(screen.getByRole('link', { name: 'Ver análisis completo' })).toHaveAttribute(
      'href',
      '/app/formularios/f2/analisis',
    );
  });

  it('el fallo de una cifra no tumba el resto', async () => {
    mockForms([published(1), published(2)]);
    mockStats((id) =>
      id === 'f2'
        ? HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'x' } }, { status: 403 })
        : HttpResponse.json(stats(7)),
    );
    open();
    const recent = await screen.findByRole('region', { name: 'Formularios recientes' });
    expect(await within(recent).findByRole('alert')).toHaveTextContent(
      'No pudimos cargar la cifra.',
    );
    expect(await within(recent).findByText('7')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Respuestas: Encuesta 2' })).toBeInTheDocument();
  });

  it('si falla la lista, ofrece reintentar', async () => {
    server.use(
      http.get(`${API}/forms`, () =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'x' } }, { status: 403 }),
      ),
    );
    open();
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});

describe('last30Days', () => {
  it('usa días de Guatemala', () => {
    const { first, today, params } = last30Days(new Date('2026-03-01T03:00:00.000Z'));
    expect([first, today]).toEqual(['2026-01-30', '2026-02-28']);
    expect(params.from).toBe('2026-01-30T06:00:00.000Z');
    expect(params.to).toBe('2026-03-01T05:59:59.999Z');
  });
});
