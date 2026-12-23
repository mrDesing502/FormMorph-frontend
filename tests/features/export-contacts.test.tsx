import { QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '@/api/query-client';
import { fileName, hasDataRows } from '@/features/responses/export/csv';
import { ExportButton } from '@/features/responses/export/export-button';
import { installDomPolyfills } from '../components/dom-polyfills';
import { resetSessions, server, signIn } from '../routes/app.helpers';
import { makeForm, makeVersion } from './forms.fixtures';

const id = 'a'.repeat(24);
const exportUrl = '*/v1/forms/:id/exports/contacts';
const CSV = '"id","submittedAt","nombre"\r\n"r1","2026-01-15T00:00:00.000Z","José secreto"\r\n';
const condition = { all: [{ fieldKey: 'nombre', op: 'answered' }] };
const segment = (key: string, name: string) => ({
  id: key,
  formId: id,
  name,
  segment: condition,
  createdAt: '2026-01-15T00:00:00.000Z',
});

let bodies: unknown[];
let blobs: Blob[];
let names: string[];
const revoke = vi.fn();

const csv = (text = CSV, disposition?: string) =>
  new HttpResponse(text, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      ...(disposition ? { 'Content-Disposition': disposition } : {}),
    },
  });
const exportsWith = (response: () => Response) =>
  http.post(exportUrl, async ({ request }) => {
    bodies.push(await request.json());
    return response();
  });

function handlers(form: Record<string, unknown> = {}) {
  return [
    http.get('*/v1/forms/:id', () => HttpResponse.json(makeForm({ currentVersion: 2, ...form }))),
    http.get('*/v1/forms/:id/versions', () => HttpResponse.json({ items: [], nextCursor: null })),
    http.get('*/v1/forms/:id/versions/:v', () => HttpResponse.json(makeVersion({ version: 2 }))),
    http.get('*/v1/segments', ({ request }) =>
      new URL(request.url).searchParams.get('cursor')
        ? HttpResponse.json({ items: [segment('s2', 'De la página dos')], nextCursor: null })
        : HttpResponse.json({ items: [segment('s1', 'Con nombre')], nextCursor: 'c1' }),
    ),
  ];
}

beforeAll(() => {
  installDomPolyfills();
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  bodies = [];
  blobs = [];
  names = [];
  URL.createObjectURL = vi.fn((blob: Blob) => {
    blobs.push(blob);
    return 'blob:x';
  });
  URL.revokeObjectURL = revoke;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
  vi.restoreAllMocks();
  revoke.mockClear();
});
afterAll(() => server.close());

function open(search = '', role: 'owner' | 'editor' | 'viewer' = 'editor') {
  signIn(role);
  const queryClient = createQueryClient();
  const router = createMemoryRouter([{ path: '/r', element: <ExportButton formId={id} /> }], {
    initialEntries: [`/r${search}`],
  });
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { user: userEvent.setup(), router, queryClient };
}

type User = ReturnType<typeof userEvent.setup>;
const download = () => screen.getByRole('button', { name: 'Descargar CSV' });
async function openDialog(user: User) {
  await user.click(await screen.findByRole('button', { name: 'Exportar contactos' }));
}
const readBytes = (blob: Blob) =>
  new Promise<Uint8Array>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.readAsArrayBuffer(blob);
  });

describe('csv', () => {
  it('cuenta filas sin confundirse con saltos entre comillas', () => {
    expect(hasDataRows('"id","dos\r\nlíneas ""x"""\r\n')).toBe(false);
    expect(hasDataRows(CSV)).toBe(true);
  });

  it('sanea el nombre o usa el propio', () => {
    expect(fileName('attachment; filename="../../a\\b.exe"', 'x.csv')).toBe('a-b.exe.csv');
    expect(fileName('attachment', 'mio.csv')).toBe('mio.csv');
    expect(fileName(null, 'mio.csv')).toBe('mio.csv');
  });
});

describe('exportar contactos', () => {
  it('un viewer no ve el botón', () => {
    open('?segmento=s1', 'viewer');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sin publicar no se ofrece', async () => {
    server.use(...handlers({ currentVersion: 0, status: 'draft' }));
    const { queryClient } = open();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('explica el formulario anónimo', async () => {
    server.use(...handlers({ anonymous: true }));
    const { user } = open();
    await openDialog(user);
    expect(screen.getByText(/es anónimo/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Descargar CSV' })).not.toBeInTheDocument();
  });

  it('descarga con BOM y el nombre del servidor, sin dejar el CSV en las cachés', async () => {
    server.use(...handlers(), exportsWith(() => csv(CSV, 'attachment; filename="contactos-9.csv"')));
    const { user, queryClient } = open();
    await openDialog(user);
    expect(screen.getByText(/aceptaron recibir información de marketing/)).toBeInTheDocument();
    expect(bodies).toEqual([]);
    await user.dblClick(download());
    expect(await screen.findByText('Descargamos contactos-9.csv.')).toBeInTheDocument();
    expect(bodies).toEqual([{ version: 2 }]);
    expect(names).toEqual(['contactos-9.csv']);
    expect(blobs[0]?.type).toBe('text/csv;charset=utf-8');
    const bytes = await readBytes(blobs[0] as Blob);
    expect([...bytes.slice(0, 4)]).toEqual([0xef, 0xbb, 0xbf, 0x22]);
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:x'));
    const cached = JSON.stringify([
      queryClient.getQueryCache().getAll().map((query) => query.state.data),
      queryClient.getMutationCache().getAll().map((mutation) => mutation.state),
    ]);
    expect(cached).not.toContain('secreto');
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    expect(document.body.innerHTML).not.toContain('secreto');
  });

  it('empieza con la versión filtrada y avisa que las fechas no se aplican', async () => {
    server.use(...handlers(), exportsWith(() => csv()));
    const { user } = open('?version=1&desde=2026-01-01');
    await openDialog(user);
    expect(screen.getByRole('combobox', { name: 'Versión' })).toHaveTextContent('Versión 1');
    expect(screen.getByText(/fechas no se aplican/)).toBeInTheDocument();
    await user.click(download());
    await waitFor(() => expect(bodies).toEqual([{ version: 1 }]));
  });

  it('sin fechas no avisa y una versión inexistente no se usa', async () => {
    server.use(...handlers());
    const { user } = open('?version=9');
    await openDialog(user);
    expect(screen.getByRole('combobox', { name: 'Versión' })).toHaveTextContent('Versión 2');
    expect(screen.queryByText(/fechas no se aplican/)).not.toBeInTheDocument();
  });

  it('?segmento busca en las páginas siguientes, lo manda y al cerrar se quita', async () => {
    server.use(...handlers(), exportsWith(() => csv()));
    const { user, router } = open('?otro=1&segmento=s2');
    expect(await screen.findByText('Si “Nombre” tiene respuesta')).toBeInTheDocument();
    expect(bodies).toEqual([]);
    await user.click(download());
    await screen.findByText(/^Descargamos/);
    expect(bodies).toEqual([{ version: 2, segment: condition }]);
    expect(names).toEqual([`contactos-${id}-v2.csv`]);
    await user.click(screen.getByRole('button', { name: 'Listo' }));
    expect(router.state.location.search).toBe('?otro=1');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('un ?segmento inexistente avisa y no exporta', async () => {
    server.use(...handlers(), exportsWith(() => csv()));
    const { user } = open('?segmento=nada');
    expect(await screen.findByText(/No encontramos el filtro/)).toBeInTheDocument();
    expect(download()).toBeDisabled();
    await user.click(download());
    expect(bodies).toEqual([]);
  });

  it('con solo la cabecera avisa y no descarga', async () => {
    server.use(...handlers(), exportsWith(() => csv('"id","submittedAt"\r\n')));
    const { user } = open();
    await openDialog(user);
    await user.click(download());
    expect(await screen.findByText(/Nadie en esta versión aceptó marketing/)).toBeInTheDocument();
    expect(blobs).toEqual([]);
  });

  it.each([
    [413, 'EXPORT_TOO_LARGE', { max: 50000 }, /El máximo es 50.?000/],
    [400, 'INVALID_SEGMENT', undefined, /no funciona con esta versión/],
    [404, 'VERSION_NOT_FOUND', undefined, /No encontramos esa versión/],
    [403, 'FORBIDDEN', undefined, /No tienes permiso/],
    [429, 'RATE_LIMITED', undefined, /muchos intentos/],
  ])('explica el %s %s sin reintentar', async (status, code, details, message) => {
    server.use(
      ...handlers(),
      exportsWith(() =>
        HttpResponse.json({ error: { code, message: 'x', details } }, { status }),
      ),
    );
    const { user } = open();
    await openDialog(user);
    await user.click(download());
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(bodies).toHaveLength(1);
    expect(blobs).toEqual([]);
  });

  it('un corte de red no descarga nada', async () => {
    server.use(...handlers(), exportsWith(() => HttpResponse.error()));
    const { user } = open();
    await openDialog(user);
    await user.click(download());
    expect(await screen.findByText(/Se cortó la conexión/)).toBeInTheDocument();
    expect(blobs).toEqual([]);
  });

  it('cancelar aborta la petición', async () => {
    let signal: AbortSignal | undefined;
    server.use(
      ...handlers(),
      http.post(exportUrl, async ({ request }) => {
        signal = request.signal;
        await delay(200);
        return csv();
      }),
    );
    const { user } = open();
    await openDialog(user);
    await user.click(download());
    await waitFor(() => expect(signal).toBeDefined());
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(signal?.aborted).toBe(true));
    await delay(250);
    expect(blobs).toEqual([]);
  });
});
