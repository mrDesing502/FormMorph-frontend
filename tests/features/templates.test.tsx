import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';
import { makeTemplate } from './forms.fixtures';

const listUrl = '*/v1/templates';
const cloneUrl = '*/v1/templates/:id/clone';

const page = (items: unknown[], nextCursor: string | null = null) =>
  HttpResponse.json({ items, nextCursor });
const failure = (status: number, code: string, details?: unknown) =>
  HttpResponse.json({ error: { code, message: 'x', details } }, { status });

const health = makeTemplate();
const hr = makeTemplate({ id: 'e'.repeat(24), title: 'Clima laboral', industry: 'RR. HH.' });

/** Como el backend: filtra por industria exacta. */
const catalog = (items = [health, hr]) =>
  http.get(listUrl, ({ request }) => {
    const industry = new URL(request.url).searchParams.get('industry');
    return page(items.filter((item) => !industry || item.industry === industry));
  });

beforeAll(() => {
  installDomPolyfills();
  server.listen({ onUnhandledFrame: 'error' });
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

function open(path = '/app/plantillas', role: 'editor' | 'viewer' = 'editor') {
  signIn(role);
  return { user: userEvent.setup(), ...renderAt(path) };
}

const card = async (title: string) => {
  const item = (await screen.findByRole('heading', { name: title })).closest('li');
  if (!item) throw new Error(`Sin tarjeta: ${title}`);
  return within(item);
};

describe('plantillas', () => {
  it('muestra los datos; un viewer ve la vista previa pero no puede usarla', async () => {
    server.use(catalog([health]));
    const { user } = open('/app/plantillas', 'viewer');
    const item = await card(health.title);
    expect(item.getByText('Salud')).toBeInTheDocument();
    expect(item.getByText('11 preguntas')).toBeInTheDocument();
    expect(item.getByText('Mide la atención recibida.')).toBeInTheDocument();
    expect(item.queryByRole('button', { name: 'Usar plantilla' })).not.toBeInTheDocument();

    await user.click(item.getByRole('button', { name: 'Vista previa' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(await dialog.findByRole('button', { name: 'Probar envío' })).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: 'Usar plantilla' })).not.toBeInTheDocument();
  });

  it('filtra por industria en la URL sin perder las demás opciones', async () => {
    server.use(catalog());
    const { user, router } = open();
    await card(hr.title);
    await user.click(screen.getByRole('combobox', { name: 'Industria' }));
    await user.click(screen.getByRole('option', { name: 'Salud' }));

    await waitFor(() => expect(router.state.location.search).toBe('?industria=Salud'));
    await card(health.title);
    expect(screen.queryByRole('heading', { name: hr.title })).not.toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Industria' }));
    expect(screen.getByRole('option', { name: 'RR. HH.' })).toBeInTheDocument();
  });

  it('con filtro sin resultados ofrece quitarlo', async () => {
    server.use(catalog());
    const { user, router } = open('/app/plantillas?industria=Banca');
    await user.click(await screen.findByRole('button', { name: 'Quitar filtro' }));
    await card(hr.title);
    expect(router.state.location.search).toBe('');
  });

  it('sin plantillas no habla de filtros', async () => {
    server.use(catalog([]));
    open();
    expect(await screen.findByText('Todavía no hay plantillas')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitar filtro' })).not.toBeInTheDocument();
  });

  it('carga más sin borrar lo cargado si falla y avisa que faltan industrias', async () => {
    let fail = true;
    server.use(
      http.get(listUrl, ({ request }) => {
        if (new URL(request.url).searchParams.get('cursor') !== 'c1') return page([health], 'c1');
        if (!fail) return page([hr]);
        fail = false;
        return failure(400, 'BAD_REQUEST');
      }),
    );
    const { user } = open();
    await card(health.title);
    expect(screen.getByText(/Carga más plantillas para ver más industrias/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByText(/No pudimos cargar más/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: health.title })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Cargar más' }));
    await card(hr.title);
    expect(screen.queryByText(/para ver más industrias/)).not.toBeInTheDocument();
  });

  it('clona una sola vez y abre el editor', async () => {
    let calls = 0;
    server.use(
      catalog([health]),
      // Lo pide el editor al abrirse.
      http.get('*/v1/forms/nuevo', () => failure(404, 'NOT_FOUND')),
      http.post(cloneUrl, async () => {
        calls += 1;
        await delay(30);
        return HttpResponse.json({ id: 'nuevo', title: 'Copia' }, { status: 201 });
      }),
    );
    const { user, router } = open();
    const item = await card(health.title);
    await user.dblClick(item.getByRole('button', { name: 'Usar plantilla' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/app/formularios/nuevo/editar'),
    );
    expect(calls).toBe(1);
  });

  it('dice cuántos formularios caben al llegar al límite, también en la vista previa', async () => {
    server.use(
      catalog([health]),
      http.post(cloneUrl, () => failure(403, 'LIMIT_REACHED', { maxForms: 5 })),
    );
    const { user } = open();
    const item = await card(health.title);
    await user.click(item.getByRole('button', { name: 'Vista previa' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.click(dialog.getByRole('button', { name: 'Usar plantilla' }));
    expect(await dialog.findByText(/máximo de formularios \(5\)/)).toBeInTheDocument();
  });

  it('si la plantilla ya no existe, avisa y refresca la lista', async () => {
    let gone = false;
    server.use(
      http.get(listUrl, () => page(gone ? [hr] : [health, hr])),
      http.post(cloneUrl, () => {
        gone = true;
        return failure(404, 'NOT_FOUND');
      }),
    );
    const { user } = open();
    const item = await card(health.title);
    await user.click(item.getByRole('button', { name: 'Usar plantilla' }));
    expect(await screen.findByText(/ya no existe/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: health.title })).not.toBeInTheDocument(),
    );
  });

  it('un fallo de red se explica y permite reintentar', async () => {
    server.use(
      catalog([health]),
      http.post(cloneUrl, () => HttpResponse.error()),
    );
    const { user } = open();
    const item = await card(health.title);
    await user.click(item.getByRole('button', { name: 'Usar plantilla' }));
    expect(await item.findByText(/No hay conexión/)).toBeInTheDocument();
    expect(item.getByRole('button', { name: 'Usar plantilla' })).toBeEnabled();
  });
});
