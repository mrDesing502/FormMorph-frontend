import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';
import { makeForm } from './forms.fixtures';

const anyForms = '*/v1/forms';

const page = (items: unknown[], nextCursor: string | null = null) =>
  HttpResponse.json({ items, nextCursor });
const failure = (status: number, code: string, details?: unknown) =>
  HttpResponse.json({ error: { code, message: 'x', details } }, { status });
const list = (items: unknown[]) => http.get(anyForms, () => page(items));

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

function open(role: 'owner' | 'editor' | 'viewer' = 'editor') {
  signIn(role);
  return { user: userEvent.setup(), ...renderAt('/app/formularios') };
}

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Nuevo formulario' }));
  return within(screen.getByRole('dialog'));
}

describe('lista de formularios', () => {
  it('muestra los datos y enlaza según el estado', async () => {
    server.use(
      list([
        makeForm(),
        makeForm({
          id: 'f2',
          title: 'Viejo',
          status: 'archived',
          currentVersion: 2,
          anonymous: true,
        }),
      ]),
    );
    open();
    const draft = await screen.findByRole('link', {
      name: 'Encuesta de satisfacción',
    });
    expect(draft).toHaveAttribute('href', `/app/formularios/${'a'.repeat(24)}/editar`);
    expect(screen.getByRole('link', { name: 'Viejo' })).toHaveAttribute(
      'href',
      '/app/formularios/f2/versiones',
    );
    expect(screen.getByText('Sin publicar')).toBeInTheDocument();
    expect(screen.getByText('Versión 2')).toBeInTheDocument();
    expect(screen.getByText('Anónimo')).toBeInTheDocument();
    expect(screen.getByText('Archivado')).toBeInTheDocument();
  });

  it('un viewer no puede crear y enlaza a las versiones', async () => {
    server.use(list([makeForm()]));
    open('viewer');
    expect(await screen.findByRole('link', { name: 'Encuesta de satisfacción' })).toHaveAttribute(
      'href',
      `/app/formularios/${'a'.repeat(24)}/versiones`,
    );
    expect(screen.queryByRole('button', { name: 'Nuevo formulario' })).not.toBeInTheDocument();
  });

  it('explica el vacío según el rol', async () => {
    server.use(list([]));
    open('viewer');
    expect(await screen.findByText(/con permiso de edición/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nuevo formulario' })).not.toBeInTheDocument();
  });

  it('carga más con el cursor sin perder lo cargado si falla', async () => {
    let fail = true;
    server.use(
      http.get(anyForms, ({ request }) => {
        if (new URL(request.url).searchParams.get('cursor') !== 'c1') {
          return page([makeForm()], 'c1');
        }
        if (fail) {
          fail = false;
          return failure(400, 'BAD_REQUEST');
        }
        return page([makeForm({ id: 'f2', title: 'Segundo' })]);
      }),
    );
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar más');
    expect(screen.getByRole('link', { name: 'Encuesta de satisfacción' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cargar más' }));
    expect(await screen.findByRole('link', { name: 'Segundo' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cargar más' })).not.toBeInTheDocument();
  });

  it('muestra el error inicial y permite reintentar', async () => {
    server.use(
      http.get(anyForms, () => failure(403, 'FORBIDDEN'), { once: true }),
      list([]),
    );
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('Todavía no hay formularios')).toBeInTheDocument();
  });
});

describe('nuevo formulario', () => {
  it('pide título', async () => {
    server.use(list([]));
    const { user } = open();
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText('Título'), '   ');
    await user.click(dialog.getByRole('button', { name: 'Crear formulario' }));
    expect(await dialog.findByText('Escribe un título.')).toBeInTheDocument();
  });

  it('crea con el título recortado y abre el editor', async () => {
    let body: unknown;
    server.use(
      list([]),
      http.post(anyForms, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(makeForm({ id: 'nuevo' }), { status: 201 });
      }),
    );
    const { user, router } = open();
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText('Título'), '  Visitas  ');
    await user.click(dialog.getByLabelText('Respuestas anónimas'));
    await user.click(dialog.getByRole('button', { name: 'Crear formulario' }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/app/formularios/nuevo/editar'),
    );
    expect(body).toEqual({ title: 'Visitas', anonymous: true });
  });

  it('dice el máximo al llegar al límite y conserva lo escrito', async () => {
    server.use(
      list([]),
      http.post(anyForms, () => failure(403, 'LIMIT_REACHED', { maxForms: 5 })),
    );
    const { user } = open();
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText('Título'), 'Visitas');
    await user.click(dialog.getByRole('button', { name: 'Crear formulario' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent(
      'máximo de formularios (5). Archiva uno para liberar espacio.',
    );
    expect(dialog.getByLabelText('Título')).toHaveValue('Visitas');
  });

  it.each([
    [
      'validación',
      () => failure(400, 'VALIDATION_ERROR', { fieldErrors: { title: ['x'] } }),
      'Revisa el título.',
    ],
    ['red', () => HttpResponse.error(), /No hay conexión/],
  ])('avisa el error de %s sin borrar el título', async (_name, respond, text) => {
    server.use(list([]), http.post(anyForms, respond));
    const { user } = open();
    const dialog = await openDialog(user);
    await user.type(dialog.getByLabelText('Título'), 'Visitas');
    await user.click(dialog.getByRole('button', { name: 'Crear formulario' }));
    expect(await dialog.findByText(text)).toBeInTheDocument();
    expect(dialog.getByLabelText('Título')).toHaveValue('Visitas');
  });
});
