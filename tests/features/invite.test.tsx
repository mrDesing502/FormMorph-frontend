import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { API } from '../api/helpers';
import '../components/dom-polyfills';
import { renderAt, resetSessions, server, signIn } from '../routes/app.helpers';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  window.scrollTo = vi.fn();
});
afterEach(() => {
  server.resetHandlers();
  resetSessions();
});
afterAll(() => server.close());

const TOKEN = 'token-secreto-123';
const URL_INVITE = `${API}/invites/${TOKEN}`;
const URL_ACCEPT = `${URL_INVITE}/accept`;
const INVITE = { orgName: 'Clínica Sol', role: 'editor', expiresAt: '2030-03-15T18:30:00.000Z' };

const error = (status: number, code: string, details?: unknown) =>
  HttpResponse.json({ error: { code, message: 'x', details } }, { status });
const showInvite = () => server.use(http.get(URL_INVITE, () => HttpResponse.json(INVITE)));
const h1 = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });
const field = (label: string) => screen.getByLabelText(label);
const send = () => userEvent.click(screen.getByRole('button', { name: 'Aceptar invitación' }));

async function fillAndSend() {
  await h1('Únete a Clínica Sol');
  await userEvent.type(field('Tu nombre'), 'Ana López');
  await userEvent.type(field('Tu correo'), 'ana@ejemplo.com');
  await userEvent.type(field('Contraseña'), 'una-clave-larga-1');
  await send();
}

describe('aceptar invitación', () => {
  it('muestra organización, rol y vencimiento en hora de Guatemala', async () => {
    showInvite();
    const { container } = renderAt(`/invites/${TOKEN}`);
    await h1('Únete a Clínica Sol');
    expect(screen.getByText('Editor')).toBeInTheDocument();
    expect(screen.getByText(/15 de marzo de 2030.*12:30/)).toBeInTheDocument();
    expect(screen.getByText(/si ya tienes cuenta/i)).toBeInTheDocument();
    expect(field('Contraseña')).toHaveAttribute('autocomplete', 'new-password');
    expect(container).not.toHaveTextContent(TOKEN);
  });

  it('valida antes de enviar', async () => {
    showInvite();
    renderAt(`/invites/${TOKEN}`);
    await h1('Únete a Clínica Sol');
    await userEvent.type(field('Contraseña'), 'corta');
    await send();
    expect(await screen.findByRole('alert')).toHaveFocus();
    expect(field('Contraseña')).toHaveAccessibleDescription(/12 caracteres/);
  });

  it('acepta, ofrece entrar y no deja la contraseña en la caché', async () => {
    showInvite();
    server.use(http.post(URL_ACCEPT, () => HttpResponse.json({ userId: 'u9' }, { status: 201 })));
    const { queryClient } = renderAt(`/invites/${TOKEN}`);
    await fillAndSend();

    const title = await h1('Ya eres parte de Clínica Sol');
    await waitFor(() => expect(title.closest('[tabindex="-1"]')).toHaveFocus());
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/login');
    const cached = queryClient.getMutationCache().getAll().map((m) => m.state);
    expect(JSON.stringify(cached)).not.toContain('una-clave-larga-1');
  });

  it.each([
    ['tras aceptar', () => HttpResponse.json({ userId: 'u9' }, { status: 201 }), 'Entrar'],
    ['si ya era miembro', () => error(409, 'ALREADY_MEMBER'), 'Entrar a tu cuenta'],
  ])('%s, entrar no reutiliza la sesión de otra organización', async (_case, resolver, link) => {
    signIn('owner', 'u1', 'otra');
    showInvite();
    server.use(http.post(URL_ACCEPT, resolver));
    const { router } = renderAt(`/invites/${TOKEN}`);
    await fillAndSend();
    const main = within(screen.getByRole('main'));
    await userEvent.click(await main.findByRole('link', { name: link }));

    expect(await h1('Entrar')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('volver a la pestaña tras aceptar no cambia el éxito por «no es válida»', async () => {
    showInvite();
    server.use(http.post(URL_ACCEPT, () => HttpResponse.json({ userId: 'u9' }, { status: 201 })));
    renderAt(`/invites/${TOKEN}`);
    await fillAndSend();
    await h1('Ya eres parte de Clínica Sol');

    const view = vi.fn(() => error(410, 'INVITE_INVALID'));
    server.use(http.get(URL_INVITE, view));
    act(() => void window.dispatchEvent(new Event('visibilitychange')));
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(view).not.toHaveBeenCalled();
    expect(await h1('Ya eres parte de Clínica Sol')).toBeInTheDocument();
  });

  it('cuenta existente con otra contraseña: lo explica y conserva lo escrito', async () => {
    showInvite();
    server.use(http.post(URL_ACCEPT, () => error(401, 'INVALID_CREDENTIALS')));
    renderAt(`/invites/${TOKEN}`);
    await fillAndSend();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /ya hay una cuenta con ese correo y la contraseña no coincide/i,
    );
    expect(field('Tu nombre')).toHaveValue('Ana López');
    expect(field('Contraseña')).toHaveValue('una-clave-larga-1');
  });

  it('ALREADY_MEMBER ofrece entrar', async () => {
    showInvite();
    server.use(http.post(URL_ACCEPT, () => error(409, 'ALREADY_MEMBER')));
    renderAt(`/invites/${TOKEN}`);
    await fillAndSend();

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya eres parte');
    expect(screen.getByRole('link', { name: 'Entrar a tu cuenta' })).toHaveAttribute('href', '/login');
  });

  it('un VALIDATION_ERROR marca el campo', async () => {
    showInvite();
    server.use(
      http.post(URL_ACCEPT, () => error(400, 'VALIDATION_ERROR', { fieldErrors: { email: ['x'] } })),
    );
    renderAt(`/invites/${TOKEN}`);
    await fillAndSend();
    await waitFor(() => expect(field('Tu correo')).toHaveAttribute('aria-invalid', 'true'));
  });

  it.each([
    [410, 'INVITE_EXPIRED', 'Tu invitación venció'],
    [410, 'INVITE_INVALID', 'Esta invitación no es válida'],
    [403, 'ORG_SUSPENDED', 'La organización está suspendida'],
    [403, 'ORG_NOT_ACTIVE', 'La organización todavía no está activa'],
  ])('al verla, %i %s', async (status, code, title) => {
    server.use(http.get(URL_INVITE, () => error(status, code)));
    renderAt(`/invites/${TOKEN}`);
    expect(await h1(title)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Aceptar invitación' })).not.toBeInTheDocument();
  });

  it('un 410 al aceptar muestra el mismo estado final', async () => {
    showInvite();
    server.use(http.post(URL_ACCEPT, () => error(410, 'INVITE_EXPIRED')));
    renderAt(`/invites/${TOKEN}`);
    await fillAndSend();
    expect(await h1('Tu invitación venció')).toBeInTheDocument();
  });

  it('con un 500 permite reintentar', async () => {
    server.use(http.get(URL_INVITE, () => error(500, 'INTERNAL_ERROR')));
    const { queryClient } = renderAt(`/invites/${TOKEN}`);
    queryClient.setDefaultOptions({ queries: { retry: false } });
    const retry = await screen.findByRole('button', { name: 'Reintentar' });
    server.resetHandlers(http.get(URL_INVITE, () => HttpResponse.json(INVITE)));
    await userEvent.click(retry);
    expect(await h1('Únete a Clínica Sol')).toBeInTheDocument();
  });
});
