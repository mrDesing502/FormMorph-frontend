import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { formKeys } from '@/features/forms/api';
import { draftSchema, type Draft } from '@/lib/form-schema';
import { sessions } from '@/lib/session';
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
  ],
});
const form = makeForm({ draft: base });
const PATH = `/app/formularios/${form.id}/editar`;

function api({
  draft = base,
  save,
  publish,
}: {
  draft?: Draft;
  save?: (call: number) => Response | undefined;
  publish?: () => Response;
} = {}) {
  const bodies: Draft[] = [];
  let current = { ...form, draft };
  server.use(
    http.get(`${API}/forms/${form.id}`, () => HttpResponse.json(current)),
    http.put(`${API}/forms/${form.id}/draft`, async ({ request }) => {
      const body = (await request.json()) as Draft;
      bodies.push(body);
      const reply = save?.(bodies.length);
      if (reply) return reply;
      current = { ...current, draft: body };
      return HttpResponse.json(current);
    }),
    http.post(`${API}/forms/${form.id}/publish`, () => publish?.() ?? HttpResponse.json({ version: 1 })),
  );
  return bodies;
}

async function open() {
  signIn('editor');
  const view = renderAt(PATH);
  await screen.findByRole('heading', { level: 1, name: form.title }, { timeout: 3000 });
  return { user: userEvent.setup(), ...view };
}

type User = ReturnType<typeof userEvent.setup>;

const status = () => screen.getByTestId('estado-guardado');
const sees = (value: string) =>
  waitFor(() => expect(status()).toHaveTextContent(value), { timeout: 3000 });
const box = (name: string | RegExp) => screen.getByRole('textbox', { name });
const label = () => box('Texto de la pregunta');
const set = (name: string | RegExp, value: string) =>
  fireEvent.change(box(name), { target: { value } });
const write = (value: string) => {
  set('Texto de la pregunta', value);
  fireEvent.blur(label());
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const canvas = () => within(screen.getByRole('region', { name: 'Preguntas' }));
const select = (user: User, number: number) =>
  user.click(canvas().getByRole('button', { name: new RegExp(`^${number}\\.`) }));
const panel = () => within(screen.getByRole('complementary', { name: 'Propiedades' }));
const condition = () => within(panel().getByRole('group', { name: 'Mostrar solo si…' }));
async function pick(user: User, control: HTMLElement, option: string) {
  await user.click(control);
  await user.click(screen.getByRole('option', { name: option }));
}

describe('datos', () => {
  it('tras un guardado de resultado desconocido reenvía aunque se deshaga', async () => {
    const bodies = api({ save: (call) => (call === 1 ? HttpResponse.error() : undefined) });
    await open();
    set('Texto de la pregunta', 'Otro');
    await sees('No se guardó.');
    set('Texto de la pregunta', 'Canal');
    expect(status()).not.toHaveTextContent('Guardado');
    await sees('Guardado');
    expect(bodies.map((body) => body.fields[0]?.label)).toEqual(['Otro', 'Canal']);
  });

  it('una clave que pudo publicarse no cambia, aunque publicar falle', async () => {
    const bodies = api({ publish: () => HttpResponse.error() });
    const { user } = await open();
    await user.click(button('Correo'));
    await user.click(button('Publicar'));
    await user.click(button('Publicar ahora'));
    await screen.findByText(/revisa en «Versiones»/);
    await user.click(button('Cancelar'));
    write('Tu correo');
    await sees('Guardado');
    expect(bodies.at(-1)?.fields.at(-1)?.fieldKey).toMatch(/^pregunta_/);
  });

  it('si la versión actual sube, las claves quedan fijas', async () => {
    const bodies = api();
    const { user, queryClient } = await open();
    await user.click(button('Correo'));
    // react-query avisa en el siguiente ciclo.
    await act(async () => {
      queryClient.setQueryData(formKeys.detail(form.id), { ...form, currentVersion: 1 });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    write('Tu correo');
    await sees('Guardado');
    expect(bodies.at(-1)?.fields.at(-1)?.fieldKey).toMatch(/^pregunta_/);
  });

  it('guarda con los ajustes más recientes, no con los de cuando se abrió', async () => {
    const bodies = api();
    const { queryClient } = await open();
    act(() => {
      queryClient.setQueryData(formKeys.detail(form.id), {
        ...form,
        draft: { ...base, settings: { consentText: 'Texto nuevo' } },
      });
    });
    set('Texto de la pregunta', 'Otro');
    await sees('Guardado');
    expect(bodies.at(-1)?.settings).toEqual({ consentText: 'Texto nuevo' });
  });

  it('deshace un movimiento aunque la clave haya cambiado', async () => {
    const bodies = api();
    const { user } = await open();
    await select(user, 2);
    await user.click(button('Texto corto'));
    await user.click(condition().getByRole('button', { name: 'Añadir regla' }));
    await pick(user, condition().getByRole('combobox', { name: 'Pregunta' }), 'Canal');
    await pick(user, condition().getByRole('combobox', { name: 'Comparación' }), 'tiene respuesta');
    await user.click(button('Subir la pregunta 3'));
    await user.click(button('Subir la pregunta 2'));
    write('Detalle');
    const undo = await screen.findAllByRole('button', { name: 'Deshacer' });
    await user.click(undo.at(-1) as HTMLElement);
    expect(canvas().getAllByRole('listitem')[1]).toHaveTextContent('Detalle');
    await sees('Guardado');
    expect(bodies.at(-1)?.fields[1]?.fieldKey).toMatch(/^detalle_/);
  });

  it('al renombrar una clave también cambia en las condiciones a medias', async () => {
    api();
    const { user } = await open();
    await select(user, 2);
    await user.click(button('Texto corto'));
    await user.click(button('Texto corto'));
    await user.click(condition().getByRole('button', { name: 'Añadir regla' }));
    await pick(user, condition().getByRole('combobox', { name: 'Pregunta' }), 'Nueva pregunta');
    await select(user, 3);
    write('Edad');
    await select(user, 4);
    expect(condition().getByRole('combobox', { name: 'Pregunta' })).toHaveTextContent('Edad');
    expect(condition().queryByText(/ya no está disponible/)).not.toBeInTheDocument();
  });

  it('la vista previa usa los valores como se guardan', async () => {
    api();
    const { user } = await open();
    set('Opción 1', 'Web ');
    await user.click(button('Vista previa'));
    const dialog = await screen.findByRole('dialog', { name: 'Vista previa' });
    await user.click(await within(dialog).findByRole('radio', { name: 'Web' }));
    expect(within(dialog).getByRole('textbox', { name: /Motivo/ })).toBeInTheDocument();
  });

  it('cerrar sesión con cambios sin guardar pide confirmación', async () => {
    api();
    const { user } = await open();
    set('Texto de la pregunta', '');
    await user.click(button('Cerrar sesión'));
    const dialog = screen.getByRole('dialog', { name: 'Tienes cambios sin guardar' });
    await user.click(within(dialog).getByRole('button', { name: 'Seguir editando' }));
    expect(sessions.get('org').status).toBe('active');
    expect(label()).toHaveValue('');
    await user.click(button('Cerrar sesión'));
    await user.click(button('Cerrar sesión sin guardar'));
    await waitFor(() => expect(sessions.get('org').status).toBe('none'));
  });

  it('sin cambios, cerrar sesión sale directo', async () => {
    api();
    const { user } = await open();
    await user.click(button('Cerrar sesión'));
    expect(sessions.get('org').status).toBe('none');
  });
});

describe('interfaz', () => {
  it('sin elegir pregunta agrega al final; tras elegir, debajo', async () => {
    api();
    const { user } = await open();
    await user.click(button('Correo'));
    expect(canvas().getAllByRole('listitem')[2]).toHaveTextContent('Correo');
    await select(user, 1);
    await user.click(button('Fecha'));
    expect(canvas().getAllByRole('listitem')[1]).toHaveTextContent('Fecha');
  });

  it('en el panel móvil se puede deshacer una opción y un cambio de tipo', async () => {
    api();
    const { user } = await open();
    await user.click(button('Propiedades de la pregunta 1'));
    const sheet = () => within(screen.getByRole('dialog', { name: 'Propiedades' }));
    await user.click(sheet().getByRole('button', { name: 'Borrar la opción 1' }));
    await user.click(sheet().getByRole('button', { name: 'Deshacer' }));
    expect(sheet().getByRole('textbox', { name: 'Opción 1' })).toHaveValue('Web');
    await pick(user, sheet().getByRole('combobox', { name: 'Tipo de pregunta' }), 'Texto corto');
    await user.click(sheet().getByRole('button', { name: 'Deshacer' }));
    expect(sheet().getByRole('textbox', { name: 'Opción 2' })).toHaveValue('Local');
  });

  it('al cerrar el panel móvil el foco vuelve a lo que lo abrió', async () => {
    api();
    const { user } = await open();
    await user.click(button('Propiedades de la pregunta 2'));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(button('Propiedades de la pregunta 2')).toHaveFocus());
  });

  it('sin preguntas lo dice antes de publicar', async () => {
    api({ draft: draftSchema.parse({ fields: [] }) });
    const { user } = await open();
    await user.click(button('Publicar'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Agrega al menos una pregunta');
    expect(screen.queryByRole('button', { name: 'Publicar ahora' })).not.toBeInTheDocument();
  });

  it('al publicar avisa y enfoca «Compartir formulario»', async () => {
    api();
    const { user } = await open();
    await user.click(button('Publicar'));
    await user.click(button('Publicar ahora'));
    const link = await screen.findByRole('link', { name: 'Compartir formulario' });
    await waitFor(() => expect(link).toHaveFocus());
    expect(within(screen.getByRole('dialog')).getByRole('status')).toHaveTextContent(
      'Versión 1 publicada',
    );
  });

  it('el error de una regla queda unido a su control', async () => {
    api({
      draft: draftSchema.parse({
        fields: [
          base.fields[0],
          { ...base.fields[1], visibleIf: { fieldKey: 'canal', op: 'eq', value: 'Feria' } },
        ],
      }),
    });
    const { user } = await open();
    await select(user, 2);
    expect(condition().getByRole('combobox', { name: 'Valor' })).toHaveAccessibleDescription(
      /ya no existe/,
    );
  });

  it('un archivado no muestra tipos ni ayudas de edición', async () => {
    server.use(
      http.get(`${API}/forms/${form.id}`, () =>
        HttpResponse.json({ ...form, status: 'archived' }),
      ),
    );
    await open();
    expect(screen.queryByRole('heading', { name: 'Tipos de pregunta' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Enter agrega otra/)).not.toBeInTheDocument();
    expect(screen.queryByText(/No cambia al editar/)).not.toBeInTheDocument();
  });
});
