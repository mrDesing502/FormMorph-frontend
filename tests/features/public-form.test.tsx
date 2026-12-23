import { act, screen, waitFor } from '@testing-library/react';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createQueryClient } from '@/api/query-client';
import { PublicFormApp } from '@/features/public-form/app';
import { installDomPolyfills } from '../components/dom-polyfills';

const url = '*/v1/public/forms/:slug';
const server = setupServer();

const base = { required: false, sensitive: false };
const fields = [
  { ...base, type: 'short_text', fieldKey: 'nombre', label: '¿Cómo te llamas?', required: true },
  { ...base, type: 'yes_no', fieldKey: 'mascota', label: '¿Tienes mascota?' },
  {
    ...base,
    type: 'short_text',
    fieldKey: 'cual',
    label: '¿Cómo se llama?',
    visibleIf: { fieldKey: 'mascota', op: 'eq', value: true },
  },
  {
    ...base,
    type: 'long_text',
    fieldKey: 'nota',
    label: '¿Algo más?',
    requiredIf: { fieldKey: 'mascota', op: 'eq', value: false },
  },
];

const respond = (list: unknown[] = fields) =>
  http.get(url, () => HttpResponse.json({ title: 'Encuesta', version: 1, fields: list }));

beforeAll(() => {
  installDomPolyfills();
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => window.history.replaceState(null, '', '/f/abc'));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function open(list?: unknown[]) {
  server.use(respond(list));
  render(<PublicFormApp slug="abc" queryClient={createQueryClient()} />);
  return userEvent.setup();
}

const progress = () => screen.getByRole('progressbar', { name: 'Progreso' });
const textbox = (name: RegExp) => screen.findByRole('textbox', { name });
const next = () => screen.getByRole('button', { name: 'Siguiente' });
const question = (position: string) =>
  screen.getByRole('group', { name: new RegExp(`^${position}`) });

describe('formulario público', () => {
  it('muestra carga, pone el título y la primera pregunta', async () => {
    open();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando');
    expect(await textbox(/¿Cómo te llamas/)).toBeInTheDocument();
    expect(document.title).toBe('Encuesta · FormMorph');
    expect(progress()).toHaveAttribute('aria-valuetext', 'Pregunta 1 de 3');
    expect(screen.queryByRole('button', { name: 'Atrás' })).not.toBeInTheDocument();
  });

  it('no avanza con una obligatoria vacía y lleva el foco al control', async () => {
    const user = open();
    const input = await textbox(/¿Cómo te llamas/);
    await user.click(next());
    expect(screen.getByText('Escribe tu respuesta.')).toBeInTheDocument();
    expect(input).toHaveFocus();
    await user.type(input, 'Ana');
    expect(screen.queryByText('Escribe tu respuesta.')).not.toBeInTheDocument();
  });

  it('avanza con Enter, enfoca la pregunta y conserva las respuestas al volver', async () => {
    const user = open();
    await user.type(await textbox(/¿Cómo te llamas/), 'Ana{Enter}');
    expect(question('Pregunta 2 de 3')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(await textbox(/¿Cómo te llamas/)).toHaveValue('Ana');
  });

  it('la condicional aparece y desaparece, mueve el progreso y conserva lo escrito', async () => {
    const user = open();
    await user.type(await textbox(/¿Cómo te llamas/), 'Ana{Enter}');
    await user.click(screen.getByRole('radio', { name: 'Sí' }));
    // Elegir no avanza solo.
    expect(progress()).toHaveAttribute('aria-valuetext', 'Pregunta 2 de 4');
    await user.keyboard('{Enter}');
    await user.type(await textbox(/¿Cómo se llama/), 'Toby');
    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    await user.click(await screen.findByRole('radio', { name: 'No' }));
    expect(progress()).toHaveAttribute('aria-valuetext', 'Pregunta 2 de 3');
    await user.click(screen.getByRole('radio', { name: 'Sí' }));
    await user.click(next());
    expect(await textbox(/¿Cómo se llama/)).toHaveValue('Toby');
  });

  it('respeta requiredIf; Enter no envía el texto largo; termina en la revisión', async () => {
    const user = open();
    await user.type(await textbox(/¿Cómo te llamas/), 'Ana{Enter}');
    await user.click(screen.getByRole('radio', { name: 'No' }));
    await user.click(next());
    const note = await textbox(/¿Algo más/);
    await user.click(next());
    expect(screen.getByText('Escribe tu respuesta.')).toBeInTheDocument();
    await user.type(note, 'uno{Enter}dos');
    expect(note).toHaveValue('uno\ndos');
    await user.click(next());
    expect(screen.getByRole('heading', { name: 'Listo para enviar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar' })).toBeEnabled();
    expect(progress()).toHaveAttribute('aria-valuetext', 'Listo para enviar');
  });

  it('el historial retrocede y no adelanta sobre una pregunta inválida', async () => {
    const user = open();
    const input = await textbox(/¿Cómo te llamas/);
    await user.type(input, 'Ana{Enter}');
    expect(window.history.state).toBe(1);
    expect(window.location.pathname).toBe('/f/abc');

    act(() => window.history.back());
    const first = await textbox(/¿Cómo te llamas/);
    await user.clear(first);
    act(() => window.history.forward());
    expect(await screen.findByText('Escribe tu respuesta.')).toBeInTheDocument();
    await waitFor(() => expect(window.history.state).toBe(0));
    expect(progress()).toHaveAttribute('aria-valuetext', 'Pregunta 1 de 3');

    await user.type(first, 'Eva');
    act(() => window.history.forward());
    await waitFor(() =>
      expect(progress()).toHaveAttribute('aria-valuetext', 'Pregunta 2 de 3'),
    );
  });

  it('avisa al salir solo si hay respuestas sin enviar', async () => {
    const user = open();
    const input = await textbox(/¿Cómo te llamas/);
    const leave = () => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leave()).toBe(false);
    await user.type(input, 'A');
    expect(leave()).toBe(true);
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });

  it('sin preguntas no se rompe', async () => {
    open([]);
    expect(await screen.findByText('Este formulario no tiene preguntas')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar' })).not.toBeInTheDocument();
  });

  it('con error ofrece reintentar', async () => {
    let fail = true;
    server.use(
      http.get(url, () => {
        if (!fail) return HttpResponse.json({ title: 'Encuesta', version: 1, fields });
        fail = false;
        return HttpResponse.json({ error: { code: 'BAD_REQUEST', message: 'x' } }, { status: 400 });
      }),
    );
    render(<PublicFormApp slug="abc" queryClient={createQueryClient()} />);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    expect(await textbox(/¿Cómo te llamas/)).toBeInTheDocument();
  });
});
