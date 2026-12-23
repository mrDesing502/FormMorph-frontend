import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { formKeys } from '@/api/query-keys';
import { installDomPolyfills } from '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';
import { makeForm, makeVersion } from './forms.fixtures';

const FORM = 'a'.repeat(24);
const form = makeForm({ status: 'published', currentVersion: 1 });
const page = (items: unknown[]) => HttpResponse.json({ items, nextCursor: null });
const preview = (count: number, suppressed = false) =>
  HttpResponse.json({
    count,
    stats: { total: count, trend: [], fields: {}, ...(suppressed && { suppressed }) },
  });
const segment = (fieldKey: string) => ({
  id: 's1',
  formId: FORM,
  name: 'Promotores',
  segment: { fieldKey, op: 'answered' },
  createdAt: '2026-01-15T10:00:00.000Z',
});

installDomPolyfills();

let previews: unknown[] = [];

function api({
  segments = [] as unknown[],
  count = () => preview(12),
  anonymous = false,
} = {}) {
  server.use(
    http.get('*/v1/segments', () => page(segments)),
    http.get('*/v1/forms', () => page([{ ...form, anonymous }, makeForm({ id: 'd1', title: 'Borrador' })])),
    http.get(`*/v1/forms/${FORM}`, () => HttpResponse.json({ ...form, anonymous })),
    http.get(`*/v1/forms/${FORM}/versions/1`, () => HttpResponse.json(makeVersion())),
    http.post(`*/v1/forms/${FORM}/segments/preview`, async ({ request }) => {
      previews.push(await request.json());
      return count();
    }),
  );
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
  previews = [];
});
afterAll(() => server.close());

function open(role: 'owner' | 'editor' | 'viewer' = 'editor') {
  signIn(role);
  return { user: userEvent.setup(), ...renderAt('/app/segmentos') };
}

type User = ReturnType<typeof userEvent.setup>;

async function choose(user: User, label: string, option: string) {
  await user.click(await screen.findByRole('combobox', { name: label }));
  await user.click(await screen.findByRole('option', { name: option }));
}

/** Abre el editor y añade una regla todavía vacía. */
async function startRule(user: User, button = 'Nuevo segmento') {
  await user.click(await screen.findByRole('button', { name: button }));
  await choose(user, 'Formulario', form.title);
  await user.click(await screen.findByRole('button', { name: 'Añadir regla' }));
}

async function completeRule(user: User) {
  await choose(user, 'Pregunta', 'Nombre');
  await choose(user, 'Comparación', 'tiene respuesta');
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('lista de segmentos', () => {
  it('cuenta la condición en palabras y enlaza a exportar', async () => {
    api({ segments: [segment('nombre')] });
    open();
    expect(await screen.findByText('Si “Nombre” tiene respuesta')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Exportar contactos/ })).toHaveAttribute(
      'href',
      `/app/formularios/${FORM}/respuestas?segmento=s1`,
    );
  });

  it('avisa de una pregunta que ya no existe; anónimo y viewer no exportan', async () => {
    api({ segments: [segment('borrada')], anonymous: true });
    open('viewer');
    expect(await screen.findByText(/una pregunta que ya no existe/)).toBeInTheDocument();
    expect(screen.getByText(/ya no está en la versión actual/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Exportar/ })).not.toBeInTheDocument();
  });
});

describe('crear un segmento', () => {
  it('no pide nada incompleto y espera antes de contar', async () => {
    api();
    const { user } = open();
    await startRule(user);
    await wait(600);
    expect(previews).toHaveLength(0);
    await completeRule(user);
    expect(previews).toHaveLength(0);
    expect(await screen.findAllByText('12 respuestas cumplen el filtro')).not.toHaveLength(0);
    expect(previews).toEqual([{ segment: { fieldKey: 'nombre', op: 'answered' }, version: 1 }]);
    expect(screen.queryByRole('option', { name: 'Correo' })).not.toBeInTheDocument();
  });

  it('en anónimo con pocas respuestas lo oculta sin mostrar 0', async () => {
    api({ anonymous: true, count: () => preview(0, true) });
    const { user } = open();
    await startRule(user);
    await completeRule(user);
    const region = within(await screen.findByRole('region', { name: 'Vista previa del filtro' }));
    expect(
      await region.findAllByText('Oculto por privacidad: menos de 5 respuestas'),
    ).not.toHaveLength(0);
    expect(region.queryByText(/\b0\b/)).not.toBeInTheDocument();
  });

  it('un viewer cuenta pero no puede guardar', async () => {
    api();
    const { user } = open('viewer');
    await startRule(user, 'Probar un filtro');
    await completeRule(user);
    expect(await screen.findAllByText('12 respuestas cumplen el filtro')).not.toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Guardar segmento' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Nombre del segmento')).not.toBeInTheDocument();
  });

  it('un error al guardar conserva lo escrito y el nombre va recortado', async () => {
    api();
    const bodies: unknown[] = [];
    server.use(
      http.post('*/v1/segments', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(
          { error: { code: 'INVALID_SEGMENT', message: 'x', details: { target: 'nombre' } } },
          { status: 400 },
        );
      }),
    );
    const { user } = open();
    await startRule(user);
    await completeRule(user);
    await user.type(screen.getByLabelText('Nombre del segmento'), '  Mis clientes  ');
    await user.click(screen.getByRole('button', { name: 'Guardar segmento' }));
    expect(await screen.findByText(/La pregunta “Nombre” no se puede usar/)).toBeInTheDocument();
    expect(screen.getByLabelText('Nombre del segmento')).toHaveValue('  Mis clientes  ');
    expect(bodies).toMatchObject([{ name: 'Mis clientes', formId: FORM }]);
  });

  it('guarda y cierra el editor', async () => {
    api();
    server.use(http.post('*/v1/segments', () => HttpResponse.json(segment('nombre'), { status: 201 })));
    const { user } = open();
    await startRule(user);
    await completeRule(user);
    await user.type(screen.getByLabelText('Nombre del segmento'), 'Promotores');
    await user.click(screen.getByRole('button', { name: 'Guardar segmento' }));
    expect(await screen.findByText('Segmento «Promotores» guardado.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Nombre del segmento')).not.toBeInTheDocument();
  });

  it('republicar con una regla a medias no la pierde ni deja guardar la anterior', async () => {
    api();
    let current = 1;
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const bodies: unknown[] = [];
    server.use(
      http.get(`*/v1/forms/${FORM}`, () => HttpResponse.json({ ...form, currentVersion: current })),
      http.get(`*/v1/forms/${FORM}/versions/2`, async () => {
        await gate;
        return HttpResponse.json(makeVersion({ version: 2 }));
      }),
      http.post('*/v1/segments', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(segment('nombre'), { status: 201 });
      }),
    );
    const { user, queryClient } = open();
    await startRule(user);
    await completeRule(user);
    await user.type(screen.getByLabelText('Nombre del segmento'), 'Promotores');
    // Segunda regla, sin terminar.
    await user.click(screen.getByRole('button', { name: 'Añadir regla' }));

    current = 2;
    await act(() => queryClient.invalidateQueries({ queryKey: formKeys.detail(FORM) }));
    expect(await screen.findByText('Cargando preguntas…')).toBeInTheDocument();
    const save = screen.getByRole('button', { name: 'Guardar segmento' });
    expect(save).toBeDisabled();

    release();
    expect(await screen.findByText(/Falta completar la condición/)).toBeInTheDocument();
    expect(screen.getAllByRole('combobox', { name: 'Pregunta' })).toHaveLength(2);
    await user.click(save);
    expect(await screen.findByText(/Completa la condición antes de guardar/)).toBeInTheDocument();
    expect(bodies).toHaveLength(0);
  });

  it('pide confirmación antes de cerrar con cambios', async () => {
    api();
    const { user } = open();
    await startRule(user);
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.click(await screen.findByRole('button', { name: 'Seguir editando' }));
    expect(screen.getByLabelText('Nombre del segmento')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cerrar' }));
    await user.click(await screen.findByRole('button', { name: 'Cerrar sin guardar' }));
    await waitFor(() =>
      expect(screen.queryByLabelText('Nombre del segmento')).not.toBeInTheDocument(),
    );
  });
});
