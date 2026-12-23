import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from 'sonner';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { FormDetail } from '@/features/forms/api';
import { qrFileName, whatsappUrl } from '@/features/forms/share/share-utils';
import { API } from '../api/helpers';
import '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';
import { makeForm } from './forms.fixtures';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  toast.dismiss();
  server.resetHandlers();
  resetSessions();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

const published = makeForm({ status: 'published', currentVersion: 1 });
const url = `${API}/forms/${published.id}`;
const link = () => `${location.origin}/f/${published.slug}`;

function open(form: FormDetail = published, role: 'editor' | 'viewer' = 'editor') {
  server.use(http.get(url, () => HttpResponse.json(form)));
  signIn(role);
  const user = userEvent.setup();
  return { user, ...renderAt(`/app/formularios/${published.id}/compartir`) };
}

const linkField = () => screen.findByLabelText<HTMLInputElement>('Link del formulario');

describe('compartir', () => {
  it('muestra el link, el QR y el mensaje de WhatsApp', async () => {
    open(published, 'viewer');
    expect(await linkField()).toHaveValue(link());
    const external = screen.getByRole('link', { name: 'Abrir formulario' });
    expect(external).toHaveAttribute('href', link());
    expect(external).toHaveAttribute('target', '_blank');
    expect(external).toHaveAttribute('rel', 'noopener noreferrer');
    const qr = await screen.findByRole('img', { name: /Código QR que abre/ });
    expect(qr.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(screen.queryByText(/ya no recibe respuestas/i)).not.toBeInTheDocument();
  });

  it('codifica el texto editado en el link de WhatsApp', async () => {
    const { user } = open();
    const message = await screen.findByLabelText('Mensaje');
    expect(message).toHaveValue(
      `Hola, ¿me ayudas respondiendo este formulario? ${published.title}\n${link()}`,
    );
    await user.clear(message);
    await user.type(message, 'A & B? #1');
    const send = screen.getByRole('link', { name: 'Enviar por WhatsApp' });
    expect(send).toHaveAttribute('href', 'https://wa.me/?text=A%20%26%20B%3F%20%231');
    expect(send).toHaveAttribute('rel', 'noopener noreferrer');
    expect(whatsappUrl('ñ\n')).toBe('https://wa.me/?text=%C3%B1%0A');
  });

  it('copia el link y el texto, y avisa', async () => {
    const { user } = open();
    await linkField();
    await user.click(screen.getByRole('button', { name: 'Copiar link' }));
    expect(await screen.findByText('Link copiado.')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe(link());
    await user.click(screen.getByRole('button', { name: 'Copiar texto' }));
    expect(await screen.findByText('Texto copiado.')).toBeInTheDocument();
  });

  it('si no puede copiar, selecciona el texto y lo dice', async () => {
    const { user } = open();
    const field = await linkField();
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denegado'));
    await user.click(screen.getByRole('button', { name: 'Copiar link' }));
    expect(await screen.findByText(/No pudimos copiar/)).toBeInTheDocument();
    expect(field).toHaveFocus();
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(link().length);
  });

  it('descarga PNG y SVG con nombre saneado y libera el object URL', async () => {
    const create = vi.fn<(blob: Blob) => string>(() => 'blob:qr');
    const revoke = vi.fn();
    URL.createObjectURL = create as typeof URL.createObjectURL;
    URL.revokeObjectURL = revoke;
    const downloads: [string, string][] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      downloads.push([this.download, this.href.slice(0, 14)]);
    });
    const { user } = open();
    await user.click(await screen.findByRole('button', { name: 'Descargar PNG' }));
    await user.click(screen.getByRole('button', { name: 'Descargar SVG' }));
    expect(downloads).toEqual([
      ['qr-encuesta-de-satisfaccion.png', 'data:image/png'],
      ['qr-encuesta-de-satisfaccion.svg', 'blob:qr'],
    ]);
    expect(create.mock.calls[0]?.[0].type).toBe('image/svg+xml');
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('blob:qr'));
  });

  it('sanea el nombre del archivo', () => {
    expect(qrFileName('  ¿Cómo te fue? / Año 2026 ', 'png')).toBe('qr-como-te-fue-ano-2026.png');
    expect(qrFileName('../..', 'svg')).toBe('qr-formulario.svg');
  });

  it.each(['editor', 'viewer'] as const)('sin publicar no hay link ni QR (%s)', async (role) => {
    open(makeForm(), role);
    expect(await screen.findByText('Primero publica el formulario')).toBeInTheDocument();
    expect(screen.queryByLabelText('Link del formulario')).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /Código QR/ })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('link', { name: 'Ir al editor' })).toHaveLength(
      role === 'editor' ? 1 : 0,
    );
  });

  it.each([
    ['Formulario archivado', { status: 'archived' as const }],
    ['Formulario cerrado', { closesAt: '2020-01-01T12:00:00.000Z' }],
  ])('avisa: %s', async (title, overrides) => {
    open({ ...published, ...overrides });
    expect(await screen.findByText(title)).toBeInTheDocument();
    expect(screen.getByText(/ya no recibe respuestas/i)).toBeInTheDocument();
  });

  it('ofrece reintentar si falla la carga', async () => {
    server.use(
      http.get(url, () =>
        HttpResponse.json({ error: { code: 'FORBIDDEN', message: 'x' } }, { status: 403 }),
      ),
    );
    signIn('viewer');
    renderAt(`/app/formularios/${published.id}/compartir`);
    expect(await screen.findByRole('button', { name: /Reintentar/ })).toBeInTheDocument();
  });
});
