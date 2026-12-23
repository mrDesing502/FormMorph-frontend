import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessions } from '@/lib/session';
import { draftSchema, type Draft } from '@/lib/form-schema';
import { API, fakeJwt } from '../../api/helpers';
import '../../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../../routes/app.helpers';
import { makeForm } from '../forms.fixtures';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const draft = draftSchema.parse({
  fields: [
    { fieldKey: 'resuelto', type: 'yes_no', label: '¿Se resolvió?' },
    {
      fieldKey: 'motivo',
      type: 'short_text',
      label: 'Motivo',
      visibleIf: { fieldKey: 'resuelto', op: 'eq', value: true },
    },
  ],
});
const form = makeForm({ draft });
const PATH = `/app/formularios/${form.id}/editar`;
const apiError = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'server text' } }, { status });

/** `reply` decide cada respuesta del guardado; por defecto, éxito. */
function api(overrides = {}, reply?: (call: number) => Response | Promise<Response | undefined> | undefined) {
  const bodies: Draft[] = [];
  server.use(
    http.get(`${API}/forms/${form.id}`, () => HttpResponse.json({ ...form, ...overrides })),
    http.put(`${API}/forms/${form.id}/draft`, async ({ request }) => {
      const body = (await request.json()) as Draft;
      bodies.push(body);
      return (await reply?.(bodies.length)) ?? HttpResponse.json({ ...form, draft: body });
    }),
  );
  return bodies;
}

async function open(role: 'owner' | 'editor' | 'viewer' = 'editor') {
  signIn(role);
  const view = renderAt(PATH);
  await screen.findByRole('heading', { level: 1, name: form.title }, { timeout: 3000 });
  return view;
}

const text = () => screen.getByRole('textbox', { name: 'Texto de la pregunta' });
const status = () => screen.getByTestId('estado-guardado');
const type = (value: string) => fireEvent.change(text(), { target: { value } });
const sees = (value: string) =>
  waitFor(() => expect(status()).toHaveTextContent(value), { timeout: 3000 });
const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

describe('editor', () => {
  it('guarda solo tras una pausa y no pisa lo escrito', async () => {
    const bodies = api();
    await open();
    expect(status()).toHaveTextContent('Guardado');
    type('¿Todo bien? ');
    expect(status()).toHaveTextContent('Cambios sin guardar');
    expect(bodies).toHaveLength(0);
    await sees('Guardado');
    expect(bodies).toHaveLength(1);
    expect(bodies[0]?.fields[0]?.label).toBe('¿Todo bien?');
    expect(text()).toHaveValue('¿Todo bien? ');
  });

  it('con un guardado en vuelo termina enviando lo último, de uno en uno', async () => {
    let inFlight = 0;
    let most = 0;
    const bodies = api({}, async () => {
      most = Math.max(most, ++inFlight);
      await delay(300);
      inFlight -= 1;
      return undefined;
    });
    await open();
    type('Uno');
    await waitFor(() => expect(bodies).toHaveLength(1), { timeout: 3000 });
    type('Dos');
    await sees('Guardado');
    expect(bodies.map((body) => body.fields[0]?.label)).toEqual(['Uno', 'Dos']);
    expect(most).toBe(1);
  });

  it('muestra el error y reintenta', async () => {
    const bodies = api({}, (call) => (call === 1 ? apiError(400, 'INVALID_CONDITION') : undefined));
    await open();
    type('Otro');
    await sees('No se guardó.');
    expect(status()).toHaveTextContent('condición');
    await click('Reintentar');
    await sees('Guardado');
    expect(bodies).toHaveLength(2);
  });

  it('una sesión vencida no pierde nada y guarda al reingresar', async () => {
    const bodies = api({}, (call) => (call === 1 ? apiError(401, 'UNAUTHORIZED') : undefined));
    await open();
    type('Sin perder');
    await sees('Sesión vencida');
    await screen.findByRole('dialog', { name: 'Tu sesión venció' });
    expect(bodies).toHaveLength(1);
    act(() => {
      sessions.start(
        'org',
        fakeJwt({ sub: 'u1', kind: 'org', orgId: 'o1', role: 'editor', iat: 2, exp: 4102444800 }),
      );
    });
    await sees('Guardado');
    expect(bodies[1]?.fields[0]?.label).toBe('Sin perder');
    expect(screen.getByDisplayValue('Sin perder')).toBeInTheDocument();
  });

  it('si el formulario ya está archivado pasa a solo lectura sin reintentar', async () => {
    const bodies = api({}, () => apiError(409, 'FORM_ARCHIVED'));
    await open();
    type('Tarde');
    await sees('Solo lectura');
    expect(screen.queryByRole('button', { name: /Borrar/ })).not.toBeInTheDocument();
    expect(bodies).toHaveLength(1);
  });

  it('no envía un borrador con fallos y dice cuántas preguntas', async () => {
    const bodies = api();
    await open();
    type('');
    await sees('Falta corregir 1 pregunta');
    expect(screen.getAllByText('Escribe el texto de la pregunta.').length).toBeGreaterThan(0);
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(bodies).toHaveLength(0);
  });

  it('agrega una pregunta y fija su clave al salir del texto', async () => {
    const bodies = api();
    await open();
    await click('Correo');
    type('Tu correo');
    fireEvent.blur(text());
    await sees('Guardado');
    const fields = bodies.at(-1)?.fields ?? [];
    // Sin haber elegido ninguna, va al final.
    expect(fields[2]?.fieldKey).toMatch(/^tu_correo_/);
  });

  it('ordena con los botones, avisa de la condición rota y deshace', async () => {
    const bodies = api();
    await open();
    await click('Subir la pregunta 2');
    expect(await screen.findByText('Ese orden rompe una condición.')).toBeInTheDocument();
    expect(screen.getByText(/Revisa «Motivo»/)).toBeInTheDocument();
    expect(status()).toHaveTextContent('Falta corregir 1 pregunta');
    await click('Deshacer');
    await sees('Guardado');
    expect(bodies).toHaveLength(0);
  });

  it('borra una pregunta usada por otra, lo avisa y la recupera en su sitio', async () => {
    const bodies = api();
    await open();
    await click('Borrar la pregunta 1');
    expect(await screen.findByText('Borraste «¿Se resolvió?».')).toBeInTheDocument();
    expect(screen.getByText(/condiciones de «Motivo»/)).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toHaveTextContent('Motivo'));
    await click('Deshacer');
    await sees('Guardado');
    const cards = within(screen.getByRole('region', { name: 'Preguntas' })).getAllByRole('listitem');
    expect(cards[0]).toHaveTextContent('¿Se resolvió?');
    expect(bodies).toHaveLength(0);
  });

  it('ordena arrastrando con el teclado', async () => {
    const free = draftSchema.parse({
      fields: [
        { fieldKey: 'a', type: 'short_text', label: 'Primera' },
        { fieldKey: 'b', type: 'short_text', label: 'Segunda' },
      ],
    });
    const bodies = api({ draft: free });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const card = this.closest('[data-uid]');
      const index = card ? [...(card.parentElement?.children ?? [])].indexOf(card) : 0;
      return DOMRect.fromRect({ x: 0, y: index * 100, width: 300, height: 90 });
    });
    await open();
    const tick = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    const handle = screen.getByRole('button', { name: 'Arrastrar la pregunta 1' });
    handle.focus();
    fireEvent.keyDown(handle, { code: 'Space' });
    await tick();
    fireEvent.keyDown(document.activeElement as Element, { code: 'ArrowDown' });
    await tick();
    fireEvent.keyDown(document.activeElement as Element, { code: 'Space' });
    await waitFor(() => expect(bodies.at(-1)?.fields.map((f) => f.fieldKey)).toEqual(['b', 'a']), {
      timeout: 3000,
    });
  });

  it('al salir guarda lo pendiente; si no puede, avisa', async () => {
    const bodies = api({}, (call) => (call === 2 ? apiError(400, 'BAD_REQUEST') : undefined));
    server.use(
      http.get(`${API}/forms/${form.id}/versions`, () =>
        HttpResponse.json({ items: [], nextCursor: null }),
      ),
    );
    const { router } = await open();
    type('Rápido');
    await act(() => router.navigate(`/app/formularios/${form.id}/versiones`));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/versiones$/));
    expect(bodies).toHaveLength(1);

    await act(() => router.navigate(PATH));
    await screen.findByRole('heading', { level: 1, name: form.title }, { timeout: 3000 });
    type('Falla');
    await act(() => router.navigate(`/app/formularios/${form.id}/versiones`));
    expect(await screen.findByRole('dialog', { name: 'Tienes cambios sin guardar' })).toBeVisible();
    await click('Seguir editando');
    expect(router.state.location.pathname).toBe(PATH);
    expect(text()).toHaveValue('Falla');
  });

  it('un archivado se ve sin acciones', async () => {
    api({ status: 'archived' });
    await open();
    expect(screen.getByText('Formulario archivado')).toBeInTheDocument();
    expect(text()).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Agregar pregunta' })).not.toBeInTheDocument();
  });

  it('un viewer no entra', async () => {
    signIn('viewer');
    renderAt(PATH);
    expect(await screen.findByRole('heading', { name: 'No tienes permiso' })).toBeInTheDocument();
  });

  it('formulario que no existe', async () => {
    signIn('editor');
    server.use(http.get(`${API}/forms/${form.id}`, () => apiError(404, 'NOT_FOUND')));
    renderAt(PATH);
    expect(
      await screen.findByRole('heading', { name: 'No encontramos el formulario' }),
    ).toBeInTheDocument();
  });
});
