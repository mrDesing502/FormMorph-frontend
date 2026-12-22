import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { draftSchema, type Draft } from '@/lib/form-schema';
import { API } from '../../api/helpers';
import { installDomPolyfills } from '../../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../../routes/app.helpers';
import { makeForm } from '../forms.fixtures';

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

const base = draftSchema.parse({
  fields: [
    { fieldKey: 'canal', type: 'single_choice', label: 'Canal', options: ['Web', 'Local'] },
    {
      fieldKey: 'motivo',
      type: 'short_text',
      label: 'Motivo',
      visibleIf: { fieldKey: 'canal', op: 'eq', value: 'Web' },
    },
    { fieldKey: 'visitas', type: 'number', label: 'Visitas' },
    { fieldKey: 'nota', type: 'scale', label: 'Nota', min: 1, max: 5 },
  ],
});
const form = makeForm({ draft: base });

function api(overrides: Partial<typeof form> = {}, publish?: () => Response) {
  const log: string[] = [];
  const bodies: Draft[] = [];
  const published: Draft[] = [];
  let current = { ...form, ...overrides };
  server.use(
    http.get(`${API}/forms/${form.id}`, () => HttpResponse.json(current)),
    http.put(`${API}/forms/${form.id}/draft`, async ({ request }) => {
      const body = (await request.json()) as Draft;
      bodies.push(body);
      log.push('save');
      current = { ...current, draft: body };
      return HttpResponse.json(current);
    }),
    http.post(`${API}/forms/${form.id}/publish`, () => {
      log.push('publish');
      if (publish) return publish();
      published.push(current.draft);
      current = { ...current, status: 'published', currentVersion: published.length };
      return HttpResponse.json({ version: published.length });
    }),
  );
  return { log, bodies, published };
}

async function open() {
  signIn('editor');
  renderAt(`/app/formularios/${form.id}/editar`);
  await screen.findByRole('heading', { level: 1, name: form.title }, { timeout: 3000 });
  return userEvent.setup();
}

type User = ReturnType<typeof userEvent.setup>;

const status = () => screen.getByTestId('estado-guardado');
const sees = (value: string) =>
  waitFor(() => expect(status()).toHaveTextContent(value), { timeout: 3000 });
const box = (name: string | RegExp) => screen.getByRole('textbox', { name });
const set = (name: string | RegExp, value: string) =>
  fireEvent.change(box(name), { target: { value } });
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const select = async (user: User, number: number) =>
  user.click(
    within(screen.getByRole('region', { name: 'Preguntas' }))
      .getAllByRole('button', { name: new RegExp(`^${number}\\.`) })[0] as HTMLElement,
  );
async function pick(user: User, control: HTMLElement, option: string) {
  await user.click(control);
  await user.click(screen.getByRole('option', { name: option }));
}
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 1100)));

describe('propiedades', () => {
  it('obligatoria y dato sensible se guardan sin tocar la clave', async () => {
    const { bodies } = api();
    const user = await open();
    await user.click(screen.getByRole('checkbox', { name: 'Obligatoria' }));
    await user.click(screen.getByRole('checkbox', { name: 'Dato sensible' }));
    set('Texto de la pregunta', '¿Por dónde?');
    fireEvent.blur(box('Texto de la pregunta'));
    await sees('Guardado');
    expect(bodies.at(-1)?.fields[0]).toMatchObject({
      fieldKey: 'canal',
      label: '¿Por dónde?',
      required: true,
      sensitive: true,
    });
    expect(screen.getByText(/No hace falta: la pregunta ya es obligatoria/)).toBeInTheDocument();
  });

  it('en un formulario anónimo no se puede marcar como sensible', async () => {
    api({ anonymous: true });
    await open();
    expect(screen.getByRole('checkbox', { name: 'Dato sensible' })).toBeDisabled();
    expect(screen.getByRole('link', { name: 'Cambiar en ajustes' })).toHaveAttribute(
      'href',
      `/app/formularios/${form.id}/ajustes`,
    );
  });

  it('cambiar de tipo avisa de lo que se pierde y se puede deshacer', async () => {
    const { bodies } = api();
    const user = await open();
    await pick(user, screen.getByRole('combobox', { name: 'Tipo de pregunta' }), 'Texto corto');
    expect(await screen.findByText(/se quitaron opciones o límites/)).toBeInTheDocument();
    await user.click(button('Deshacer'));
    await sees('Guardado');
    expect(box('Opción 2')).toHaveValue('Local');
    expect(bodies.every((body) => body.fields[0]?.fieldKey === 'canal')).toBe(true);
  });

  it('una opción vacía o repetida queda por corregir sin perderse', async () => {
    const { bodies } = api();
    const user = await open();
    box('Opción 2').focus();
    await user.keyboard('{Enter}');
    expect(box('Opción 3')).toHaveFocus();
    expect(screen.getByText('Escribe la opción o bórrala.')).toBeInTheDocument();
    await sees('Falta corregir 1 pregunta');
    set('Opción 3', 'Web');
    expect(screen.getAllByText('Esta opción está repetida.')).toHaveLength(2);
    await pause();
    expect(bodies).toHaveLength(0);
    expect(box('Opción 3')).toHaveValue('Web');
  });

  it('pegar varias líneas crea varias opciones y se pueden ordenar y borrar', async () => {
    const { bodies } = api();
    const user = await open();
    await user.click(button('Añadir opción'));
    await user.paste('Teléfono\nFeria\n');
    expect(box('Opción 4')).toHaveFocus();
    await user.click(button('Subir la opción 4'));
    await user.click(button('Borrar la opción 2'));
    await sees('Guardado');
    expect(bodies.at(-1)?.fields[0]).toMatchObject({ options: ['Web', 'Feria', 'Teléfono'] });
  });

  it('renombrar una opción actualiza las condiciones que la usan', async () => {
    const { bodies } = api();
    const user = await open();
    await user.clear(box('Opción 1'));
    await user.type(box('Opción 1'), 'Local 2');
    await sees('Guardado');
    expect(bodies.at(-1)?.fields[1]?.visibleIf).toEqual({
      fieldKey: 'canal',
      op: 'eq',
      value: 'Local 2',
    });
  });

  it('borrar una opción usada avisa cuáles quedan afectadas y se deshace', async () => {
    const { bodies } = api();
    const user = await open();
    await user.click(button('Borrar la opción 1'));
    expect(await screen.findByText(/condiciones de «Motivo»/)).toBeInTheDocument();
    await sees('Falta corregir 1 pregunta');
    await user.click(button('Deshacer'));
    await sees('Guardado');
    expect(box('Opción 1')).toHaveValue('Web');
    expect(bodies).toHaveLength(0);
  });

  it('un límite a medias o incoherente no se guarda', async () => {
    const { bodies } = api();
    const user = await open();
    await select(user, 3);
    set('Mínimo (opcional)', '-');
    expect(screen.getByText(/Escribe un número, por ejemplo/)).toBeInTheDocument();
    await select(user, 1);
    await select(user, 3);
    expect(box('Mínimo (opcional)')).toHaveValue('-');
    set('Mínimo (opcional)', '10');
    set('Máximo (opcional)', '2');
    expect(screen.getByText('El máximo debe ser mayor que el mínimo.')).toBeInTheDocument();
    await pause();
    expect(bodies).toHaveLength(0);
    set('Máximo (opcional)', '20');
    await sees('Guardado');
    expect(bodies.at(-1)?.fields[2]).toMatchObject({ min: 10, max: 20 });
  });

  it('la escala pide enteros de -100 a 100', async () => {
    const { bodies } = api();
    const user = await open();
    await select(user, 4);
    set('Máximo', '101');
    expect(screen.getByText('Usa un número entero entre -100 y 100.')).toBeInTheDocument();
    set('Máximo', '');
    expect(screen.getByText('Escribe un número.')).toBeInTheDocument();
    set('Máximo', '10');
    await sees('Guardado');
    expect(bodies.at(-1)?.fields[3]).toMatchObject({ min: 1, max: 10 });
  });

  it('una condición a medias sobrevive al cambiar de pregunta y al cerrar el panel', async () => {
    const { bodies } = api();
    const user = await open();
    await user.click(button('Propiedades de la pregunta 3'));
    const dialog = () => within(screen.getByRole('dialog', { name: 'Propiedades' }));
    const group = () => within(dialog().getByRole('group', { name: 'Mostrar solo si…' }));
    await user.click(group().getByRole('button', { name: 'Añadir regla' }));
    await pick(user, group().getByRole('combobox', { name: 'Pregunta' }), 'Canal');
    await sees('Falta corregir 1 pregunta');
    await user.click(dialog().getByRole('button', { name: 'Cerrar' }));
    await select(user, 1);
    await pause();
    expect(status()).toHaveTextContent('Falta corregir 1 pregunta');
    expect(bodies).toHaveLength(0);

    await user.click(button('Propiedades de la pregunta 3'));
    expect(group().getByRole('combobox', { name: 'Pregunta' })).toHaveTextContent('Canal');
    // Solo ofrece las anteriores.
    await user.click(group().getByRole('combobox', { name: 'Pregunta' }));
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Canal', 'Motivo']);
    await user.keyboard('{Escape}');
    await pick(user, group().getByRole('combobox', { name: 'Comparación' }), 'tiene respuesta');
    await sees('Guardado');
    expect(bodies.at(-1)?.fields[2]?.visibleIf).toEqual({ fieldKey: 'canal', op: 'answered' });
  });

  it('la tarjeta cuenta la condición', async () => {
    api();
    await open();
    expect(screen.getByText('Se muestra: Si “Canal” es “Web”')).toBeInTheDocument();
  });
});

describe('vista previa y publicar', () => {
  it('la vista previa usa los cambios sin guardar', async () => {
    const { bodies } = api();
    const user = await open();
    set('Texto de la pregunta', 'Aún sin guardar');
    await user.click(button('Vista previa'));
    const dialog = await screen.findByRole('dialog', { name: 'Vista previa' });
    expect(await within(dialog).findByText('Aún sin guardar')).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it('publica guardando antes, y al volver a publicar conserva la clave', async () => {
    const { log, published } = api({ draft: draftSchema.parse({ fields: [] }) });
    const user = await open();
    await user.click(button('Correo'));
    set('Texto de la pregunta', 'Tu correo');
    fireEvent.blur(box('Texto de la pregunta'));
    await user.click(button('Publicar'));
    await user.click(button('Publicar ahora'));
    await screen.findByRole('dialog', { name: 'Versión 1 publicada' });
    expect(log).toEqual(['save', 'publish']);
    await user.click(button('Entendido'));

    set('Texto de la pregunta', 'Tu correo del trabajo');
    fireEvent.blur(box('Texto de la pregunta'));
    await user.click(button(/Publicar|Publicado/));
    await user.click(button('Publicar ahora'));
    await screen.findByRole('dialog', { name: 'Versión 2 publicada' });
    expect(log).toEqual(['save', 'publish', 'save', 'publish']);
    const keys = published.map((draft) => draft.fields[0]?.fieldKey);
    expect(keys[0]).toMatch(/^tu_correo_/);
    expect(keys[1]).toBe(keys[0]);
  });

  it('con algo por corregir no publica', async () => {
    const { log } = api();
    const user = await open();
    set('Texto de la pregunta', '');
    await user.click(button('Publicar'));
    await user.click(button('Publicar ahora'));
    expect(await screen.findByText(/No publicamos porque/)).toBeInTheDocument();
    expect(log).toEqual([]);
  });

  it('si está archivado el editor queda en solo lectura', async () => {
    api({}, () =>
      HttpResponse.json({ error: { code: 'FORM_ARCHIVED', message: 'x' } }, { status: 409 }),
    );
    const user = await open();
    await user.click(button('Publicar'));
    await user.click(button('Publicar ahora'));
    await user.click(await screen.findByRole('button', { name: 'Entendido' }));
    await sees('Solo lectura');
    expect(box('Texto de la pregunta')).toHaveAttribute('readonly');
  });
});
