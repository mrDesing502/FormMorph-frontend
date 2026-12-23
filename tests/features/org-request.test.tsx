import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { API } from '../api/helpers';
import '../components/dom-polyfills';
import { renderAt, resetSessions, server } from '../routes/app.helpers';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const URL_REQUESTS = `${API}/org-requests`;
const field = (label: string) => screen.getByLabelText(label);
const send = () => userEvent.click(screen.getByRole('button', { name: 'Enviar solicitud' }));
const error = (status: number, code: string, details?: unknown, headers?: HeadersInit) =>
  HttpResponse.json({ error: { code, message: 'x', details } }, { status, ...(headers && { headers }) });

async function open() {
  renderAt('/solicitar');
  await screen.findByRole('heading', { level: 1, name: 'Solicita tu organización' });
}

async function fill() {
  await userEvent.type(field('Nombre de la organización'), 'Clínica Sol');
  await userEvent.type(field('Rubro'), 'Salud');
  await userEvent.type(field('Tu nombre'), 'Ana López');
  await userEvent.type(field('Tu correo'), 'Ana@Ejemplo.com');
  await userEvent.type(field('Tu teléfono'), '+502 5555 1234');
}

describe('solicitar organización', () => {
  it('valida antes de enviar y no llama al servidor', async () => {
    const post = vi.fn(() => HttpResponse.json({ id: '1', status: 'pending' }, { status: 201 }));
    server.use(http.post(URL_REQUESTS, post));
    await open();
    await userEvent.type(field('Tu teléfono'), 'abc');
    await send();

    expect(await screen.findByRole('alert')).toHaveFocus();
    expect(field('Nombre de la organización')).toHaveAttribute('aria-invalid', 'true');
    expect(field('Tu teléfono')).toHaveAccessibleDescription(/teléfono válido/);
    expect(post).not.toHaveBeenCalled();
  });

  it('envía los datos normalizados y confirma que queda pendiente', async () => {
    let body: unknown;
    server.use(
      http.post(URL_REQUESTS, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ id: '1', status: 'pending' }, { status: 201 });
      }),
    );
    await open();
    await fill();
    await send();

    const title = await screen.findByRole('heading', { level: 1, name: 'Solicitud enviada' });
    expect(screen.getByText(/pendiente de aprobación/)).toBeInTheDocument();
    await waitFor(() => expect(title.closest('[tabindex="-1"]')).toHaveFocus());
    expect(body).toEqual({
      orgName: 'Clínica Sol',
      industry: 'Salud',
      contactName: 'Ana López',
      contactEmail: 'ana@ejemplo.com',
      contactPhone: '+502 5555 1234',
    });
  });

  it.each([
    ['409', () => error(409, 'ORG_REQUEST_PENDING'), /ya recibimos una solicitud/i],
    ['429', () => error(429, 'RATE_LIMITED', undefined, { 'Retry-After': '1800' }), /en 30 minutos/],
  ])('%s avisa y conserva lo escrito', async (_status, resolver, message) => {
    server.use(http.post(URL_REQUESTS, resolver));
    await open();
    await fill();
    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(field('Nombre de la organización')).toHaveValue('Clínica Sol');
    expect(field('Tu teléfono')).toHaveValue('+502 5555 1234');
  });

  it('un VALIDATION_ERROR marca el campo con nuestro texto', async () => {
    server.use(
      http.post(URL_REQUESTS, () =>
        error(400, 'VALIDATION_ERROR', { formErrors: [], fieldErrors: { contactEmail: ['Invalid'] } }),
      ),
    );
    await open();
    await fill();
    await send();

    await waitFor(() => expect(field('Tu correo')).toHaveAttribute('aria-invalid', 'true'));
    expect(field('Tu correo')).toHaveAccessibleDescription(/revisa el dato/i);
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(field('Tu correo')).toHaveValue('Ana@Ejemplo.com');
  });
});
