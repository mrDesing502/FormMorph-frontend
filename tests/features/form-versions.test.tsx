import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';
import { makeForm, makeVersion } from './forms.fixtures';

const id = 'a'.repeat(24);
const base = `/app/formularios/${id}/versiones`;

const summary = (version: number) => {
  const { publishedAt, publishedBy } = makeVersion();
  return { id: `v${version}`, version, publishedAt, publishedBy };
};
const failure = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'x' } }, { status });
const page = (versions: number[], nextCursor: string | null = null) =>
  HttpResponse.json({ items: versions.map(summary), nextCursor });

function detail(version: number) {
  const fixture = makeVersion({ version });
  const fields = fixture.fields.map((field, index) =>
    version > 1 && index === 0 ? { ...field, label: 'Tu nombre' } : field,
  );
  return { ...fixture, fields };
}

const handlers = (versions: number[]) => [
  http.get('*/v1/forms/:id', () => HttpResponse.json(makeForm({ currentVersion: versions.length }))),
  http.get('*/v1/forms/:id/versions', () => page(versions)),
  http.get('*/v1/forms/:id/versions/:v', ({ params }) =>
    versions.includes(Number(params.v))
      ? HttpResponse.json(detail(Number(params.v)))
      : failure(404, 'NOT_FOUND'),
  ),
];

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

function open(search = '', role: 'owner' | 'editor' | 'viewer' = 'viewer') {
  signIn(role);
  return { user: userEvent.setup(), ...renderAt(base + search) };
}

describe('versiones', () => {
  it('compara por defecto la última con la anterior y marca la actual', async () => {
    server.use(...handlers([2, 1]));
    open();
    expect(
      await screen.findByRole('heading', { name: 'Cambios de la versión 1 a la 2' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText('Texto: antes “Nombre”, ahora “Tu nombre”.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Actual')).toHaveLength(1);
    expect(screen.queryByText('c'.repeat(24))).not.toBeInTheDocument();
  });

  it('abre el contenido de una versión, lleva el foco y lo guarda en la URL', async () => {
    server.use(...handlers([2, 1]));
    const { user, router } = open();
    await user.click(await screen.findByRole('link', { name: 'Ver preguntas de la versión 1' }));
    expect(router.state.location.search).toBe('?v=1');
    const panel = screen.getByRole('region', { name: 'Detalle de la versión' });
    expect(panel).toHaveFocus();
    expect(await within(panel).findByText('Se muestra: Si “¿Se resolvió?” es Sí')).toBeVisible();
  });

  it('con una sola versión no ofrece comparar', async () => {
    server.use(...handlers([1]));
    open();
    expect(
      await screen.findByRole('heading', { name: 'Preguntas de la versión 1' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Ver cambios/ })).not.toBeInTheDocument();
  });

  it.each(['?a=1&b=x', '?a=1', '?a=2&b=2', '?v=0'])('trata la URL inválida %s', async (search) => {
    server.use(...handlers([2, 1]));
    open(search);
    expect(await screen.findByText('Esa dirección no es válida')).toBeInTheDocument();
  });

  it('explica una versión que no existe', async () => {
    server.use(...handlers([2, 1]));
    open('?a=1&b=9');
    expect(await screen.findByText('La versión 9 no existe')).toBeInTheDocument();
  });

  it('un error al cargar más no borra lo cargado', async () => {
    server.use(
      http.get('*/v1/forms/:id/versions', ({ request }) =>
        new URL(request.url).searchParams.has('cursor')
          ? failure(400, 'BAD_REQUEST')
          : page([2], 'c1'),
      ),
      ...handlers([2, 1]),
    );
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByText(/No pudimos cargar más/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Versión 2' })).toBeInTheDocument();
  });

  it.each([
    ['editor', true],
    ['viewer', false],
  ] as const)('sin publicar, %s ve el editor: %s', async (role, visible) => {
    server.use(...handlers([]));
    open('', role);
    expect(await screen.findByText('Todavía no hay versiones')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Borrador')).toBeInTheDocument());
    expect(screen.queryByRole('link', { name: 'Ir al editor' }) !== null).toBe(visible);
  });
});
