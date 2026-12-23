import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { sessions } from '@/lib/session';
import { fakeJwt, platformToken } from '../api/helpers';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server } from '../routes/app.helpers';
import { makeTemplate } from './forms.fixtures';

const LIST = '*/v1/platform/templates';
const ONE = '*/v1/platform/templates/:id';
const PATH = '/plataforma/plantillas';

const page = (items: unknown[], nextCursor: string | null = null) =>
  HttpResponse.json({ items, nextCursor });
const fail = (status: number, code: string) =>
  HttpResponse.json({ error: { code, message: 'x' } }, { status });

const health = makeTemplate();
const hr = makeTemplate({ id: 'e'.repeat(24), title: 'Clima laboral', industry: 'RR. HH.' });

const catalog = (items = [health, hr]) =>
  http.get(LIST, ({ request }) => {
    const industry = new URL(request.url).searchParams.get('industry');
    return page(items.filter((item) => !industry || item.industry === industry));
  });

installDomPolyfills();
beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

function open(path = PATH) {
  sessions.start('platform', platformToken());
  return { user: userEvent.setup(), ...renderAt(path) };
}

const heading = (name: string | RegExp) =>
  screen.findByRole('heading', { name }, { timeout: 3000 });
const card = async (title: string) => {
  const item = (await heading(title)).closest('li');
  if (!item) throw new Error(`Sin tarjeta: ${title}`);
  return within(item);
};
const field = (name: string) => screen.getByRole('textbox', { name });
const set = (name: string, value: string) =>
  fireEvent.change(
    name === 'Industria' ? screen.getByRole('combobox', { name }) : field(name),
    { target: { value } },
  );
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));

async function fillNew() {
  await heading('Nueva plantilla');
  set('Título', '  Encuesta  ');
  set('Industria', 'Banca');
  await click('Correo');
  set('Texto de la pregunta', 'Tu correo');
  fireEvent.blur(field('Texto de la pregunta'));
}

describe('plantillas de la plataforma: lista', () => {
  it('muestra, filtra por industria y ofrece quitar un filtro vacío', async () => {
    server.use(catalog());
    const { user, router } = open(`${PATH}?industria=Banco`);
    await user.click(await screen.findByRole('button', { name: 'Quitar filtro' }));
    await card(health.title);
    expect(router.state.location.search).toBe('');

    await user.click(screen.getByRole('combobox', { name: 'Industria' }));
    await user.click(screen.getByRole('option', { name: 'Salud' }));
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: hr.title })).not.toBeInTheDocument(),
    );
    expect(router.state.location.search).toBe('?industria=Salud');
  });

  it('sin plantillas invita a crear la primera', async () => {
    server.use(catalog([]));
    open();
    expect(await screen.findByText('Todavía no hay plantillas')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Nueva plantilla' })).toBeInTheDocument();
  });

  it('borra tras confirmar, la quita y lleva el foco al título', async () => {
    let gone = false;
    server.use(
      http.get(LIST, () => page(gone ? [hr] : [health, hr])),
      http.delete(ONE, () => {
        gone = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { user } = open();
    await user.click((await card(health.title)).getByRole('button', { name: 'Borrar' }));
    const dialog = within(screen.getByRole('alertdialog'));
    expect(dialog.getByText(/no cambian/)).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Borrar plantilla' }));

    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: health.title })).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 1, name: 'Plantillas' })).toHaveFocus(),
    );
  });
});

describe('plantillas de la plataforma: crear', () => {
  it('envía el cuerpo exacto una sola vez y vuelve a la lista sin aviso', async () => {
    const bodies: unknown[] = [];
    server.use(
      catalog([]),
      http.post(LIST, async ({ request }) => {
        bodies.push(await request.json());
        await delay(30);
        return HttpResponse.json(health, { status: 201 });
      }),
    );
    const { user, router } = open(`${PATH}/nueva`);
    await fillNew();
    set('Texto de consentimiento (opcional)', ' Acepto el uso ');
    await user.dblClick(screen.getByRole('button', { name: 'Crear plantilla' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(PATH));
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toStrictEqual({
      title: 'Encuesta',
      industry: 'Banca',
      fields: [
        {
          fieldKey: expect.stringMatching(/^tu_correo/),
          type: 'email',
          label: 'Tu correo',
          required: false,
          sensitive: expect.any(Boolean),
        },
      ],
      settings: { consentText: 'Acepto el uso' },
    });
  });

  it('resume los errores y lleva el foco al campo y a la pregunta', async () => {
    server.use(catalog([]));
    open(`${PATH}/nueva`);
    await heading('Nueva plantilla');
    await click('Crear plantilla');
    const summary = screen.getByText('Revisa estos datos').closest('[role="alert"]');
    expect(summary).toHaveFocus();
    await click('Escribe el título.');
    expect(field('Título')).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Agrega al menos una pregunta.' })).toBeInTheDocument();

    await click('Correo');
    set('Texto de la pregunta', '');
    await click('Pregunta 1: Escribe el texto de la pregunta.');
    expect(document.activeElement).toHaveAttribute('data-action', 'select');
  });

  it('si no hay respuesta pide revisar la lista antes de repetir', async () => {
    const sent: ReturnType<typeof makeTemplate>[] = [];
    server.use(
      catalog([]),
      http.post(LIST, async ({ request }) => {
        sent.push((await request.json()) as ReturnType<typeof makeTemplate>);
        return HttpResponse.error();
      }),
    );
    open(`${PATH}/nueva`);
    await fillNew();
    await click('Crear plantilla');
    expect(await screen.findByText('No sabemos si la plantilla se creó')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear plantilla' })).toBeDisabled();
    expect(field('Título')).toHaveValue('  Encuesta  ');

    // Una antigua con el mismo título no es la recién creada.
    const old = makeTemplate({ title: 'Encuesta' });
    server.use(catalog([old]));
    await click('Revisar la lista');
    expect(await screen.findByText(/No aparece «Encuesta»/)).toBeInTheDocument();

    server.use(catalog([makeTemplate({ ...sent[0], id: 'f'.repeat(24) }), old]));
    await click('Revisar la lista');
    expect(await screen.findByText(/quedará duplicada/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Crear plantilla' })).toBeEnabled();
    expect(sent).toHaveLength(1);
  });

  it('avisa al salir con una plantilla a medias', async () => {
    server.use(catalog([]));
    const { user, router } = open(`${PATH}/nueva`);
    await heading('Nueva plantilla');
    await click('Correo');
    await user.click(screen.getByRole('link', { name: 'Volver a plantillas' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Tienes cambios sin guardar' }));
    await user.click(dialog.getByRole('button', { name: 'Seguir editando' }));
    expect(router.state.location.pathname).toBe(`${PATH}/nueva`);
  });
});

describe('plantillas de la plataforma: editar', () => {
  const secondPage = () =>
    http.get(LIST, ({ request }) =>
      new URL(request.url).searchParams.get('cursor') === 'c1' ? page([hr]) : page([health], 'c1'),
    );

  it('la busca en la segunda página y omite la descripción vacía en PUT', async () => {
    let body: Record<string, unknown> = {};
    server.use(
      secondPage(),
      http.put(ONE, async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(hr);
      }),
    );
    const { user, router } = open(`${PATH}/${hr.id}`);
    await heading(`Editar «${hr.title}»`);
    set('Descripción (opcional)', '  ');
    await click('Guardar cambios');
    await waitFor(() => expect(body.title).toBe(hr.title));
    expect(body).not.toHaveProperty('description');
    expect(Object.keys(body).sort()).toEqual(['fields', 'industry', 'settings', 'title']);

    // Ya guardado, salir no pregunta.
    await user.click(screen.getByRole('link', { name: 'Volver a plantillas' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(PATH));
  });

  it('si no está, lo dice y enlaza a la lista', async () => {
    server.use(secondPage());
    open(`${PATH}/nada`);
    expect(await heading('No encontramos la plantilla')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a plantillas' })).toBeInTheDocument();
  });

  it('si la borraron, lo explica y conserva lo escrito', async () => {
    server.use(
      catalog([health]),
      http.put(ONE, () => fail(404, 'NOT_FOUND')),
    );
    open(`${PATH}/${health.id}`);
    await heading(`Editar «${health.title}»`);
    set('Título', 'Otro título');
    await click('Guardar cambios');
    expect(await screen.findByText('Esta plantilla ya no existe')).toBeInTheDocument();
    expect(field('Título')).toHaveValue('Otro título');
  });

  it('tras vencer la sesión, lo escrito sigue ahí al reingresar', async () => {
    server.use(
      catalog([health]),
      http.put(ONE, () => fail(401, 'UNAUTHORIZED')),
    );
    open(`${PATH}/${health.id}`);
    await heading(`Editar «${health.title}»`);
    set('Título', 'Sin perder');
    await click('Guardar cambios');
    await screen.findByRole('dialog', { name: 'Tu sesión venció' });
    act(() => {
      sessions.start('platform', fakeJwt({ sub: 'p1', kind: 'platform', iat: 2, exp: 4102444800 }));
    });
    expect(screen.getByDisplayValue('Sin perder')).toBeInTheDocument();
  });
});
