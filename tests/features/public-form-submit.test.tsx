import { onlineManager } from '@tanstack/react-query';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createQueryClient } from '@/api/query-client';
import { PublicFormApp } from '@/features/public-form/app';
import { installDomPolyfills } from '../components/dom-polyfills';

const formUrl = '*/v1/public/forms/:slug';
const sendUrl = '*/v1/public/forms/:slug/responses';
const server = setupServer();

const base = { required: false, sensitive: false };
const name = { ...base, type: 'short_text', fieldKey: 'nombre', label: '¿Cómo te llamas?' };
const city = { ...base, type: 'short_text', fieldKey: 'ciudad', label: '¿Dónde vives?' };
const mail = { ...base, type: 'email', fieldKey: 'correo', label: '¿Tu correo?' };

let bodies: unknown[] = [];

beforeAll(() => {
  installDomPolyfills();
  server.listen({ onUnhandledFrame: 'error' });
});
beforeEach(() => {
  bodies = [];
  window.history.replaceState(null, '', '/f/abc');
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
});
afterAll(() => server.close());

const fail = (status: number, code: string, extra: object = {}, headers?: HeadersInit) =>
  HttpResponse.json(
    { error: { code, message: 'x', ...extra } },
    { status, ...(headers ? { headers } : {}) },
  );
const created = () => HttpResponse.json({ id: 'r1' }, { status: 201 });

/** Responde en orden; la última respuesta se repite. */
function replies(...list: (() => Response)[]) {
  server.use(
    http.post(sendUrl, async ({ request }) => {
      bodies.push(await request.json());
      const reply = list[Math.min(bodies.length, list.length) - 1] ?? created;
      return reply();
    }),
  );
}

function open(fields: unknown[] = [name], extra: object = {}) {
  server.use(
    http.get(formUrl, () =>
      HttpResponse.json({ title: 'Encuesta', version: 3, fields, ...extra }),
    ),
  );
  const queryClient = createQueryClient();
  render(<PublicFormApp slug="abc" queryClient={queryClient} />);
  return { user: userEvent.setup(), queryClient };
}

type User = ReturnType<typeof userEvent.setup>;

const send = () => screen.getByRole('button', { name: 'Enviar' });
const dataBox = () => screen.getByRole('checkbox', { name: /Acepto el uso de mis datos/ });
const marketingBox = () => screen.getByRole('checkbox', { name: /novedades/ });
const heading = (text: RegExp) => screen.findByRole('heading', { name: text });
const leaveWarns = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};

/** Contesta cada pregunta en orden hasta el paso final. */
async function answer(user: User, ...values: string[]) {
  for (const value of values) {
    const input = await screen.findByRole('textbox');
    if (value) await user.type(input, value);
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
  }
  await heading(/Listo para enviar/);
}

describe('envío', () => {
  it('sin sensibles ni contacto manda solo versión y respuestas', async () => {
    const { user } = open();
    replies(created);
    await answer(user, 'Ana');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    await user.click(send());
    const title = await heading(/Gracias/);
    expect(title).toHaveFocus();
    expect(document.title).toBe('Respuesta enviada · FormMorph');
    expect(bodies).toEqual([{ version: 3, answers: { nombre: 'Ana' } }]);
  });

  it('con sensibles pide la casilla sin marcar; si falta, no envía', async () => {
    const { user } = open([name, mail], { consentText: 'Línea uno\nLínea dos' });
    replies(created);
    await answer(user, 'Ana', 'ana@ejemplo.com');
    expect(screen.getByText(/Línea uno/)).toHaveTextContent('Línea dos');
    expect(dataBox()).not.toBeChecked();
    expect(marketingBox()).not.toBeChecked();
    await user.click(send());
    expect(screen.getByText('Marca esta casilla para poder enviar.')).toBeInTheDocument();
    expect(dataBox()).toHaveFocus();
    expect(bodies).toEqual([]);
    await user.click(dataBox());
    await user.click(send());
    await heading(/Gracias/);
    expect(bodies).toEqual([
      {
        version: 3,
        answers: { nombre: 'Ana', correo: 'ana@ejemplo.com' },
        consent: { given: true, marketing: false },
      },
    ]);
  });

  it('con consentText nulo muestra un texto genérico', async () => {
    const { user } = open([name], { consentText: null });
    await answer(user, 'Ana');
    expect(screen.getByText(/datos sensibles/)).toBeInTheDocument();
    expect(dataBox()).not.toBeChecked();
  });

  it('marketing sin sensibles: given false y marketing según la casilla', async () => {
    const { user } = open([mail]);
    replies(created);
    await answer(user, 'ana@ejemplo.com');
    await user.click(marketingBox());
    await user.click(send());
    await heading(/Gracias/);
    expect(bodies).toEqual([
      {
        version: 3,
        answers: { correo: 'ana@ejemplo.com' },
        consent: { given: false, marketing: true },
      },
    ]);
  });

  it('sin contacto respondido no ofrece marketing', async () => {
    const { user } = open([mail]);
    await answer(user, '');
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('no manda la respuesta de una pregunta oculta', async () => {
    const { user } = open([
      { ...base, type: 'yes_no', fieldKey: 'mascota', label: '¿Mascota?' },
      { ...city, visibleIf: { fieldKey: 'mascota', op: 'eq', value: true } },
    ]);
    replies(created);
    await user.click(await screen.findByRole('radio', { name: 'Sí' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.type(await screen.findByRole('textbox'), 'Toby');
    await user.click(screen.getByRole('button', { name: 'Atrás' }));
    await user.click(await screen.findByRole('radio', { name: 'No' }));
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await heading(/Listo/);
    await user.click(send());
    await heading(/Gracias/);
    expect(bodies).toEqual([{ version: 3, answers: { mascota: false } }]);
  });

  it('el honeypot no se ve ni se anuncia; si se llena, se manda', async () => {
    const { user } = open();
    replies(created);
    await answer(user, 'Ana');
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    const trap = document.querySelector<HTMLInputElement>('[data-trap] input');
    expect(trap).toHaveAttribute('tabindex', '-1');
    expect(trap).toHaveAttribute('autocomplete', 'off');
    expect(trap?.closest('[aria-hidden="true"]')).not.toBeNull();
    if (trap) trap.value = 'http://spam.test';
    await user.click(send());
    await heading(/Gracias/);
    expect(bodies).toEqual([
      { version: 3, answers: { nombre: 'Ana' }, website: 'http://spam.test' },
    ]);
  });

  it('doble clic envía una sola vez', async () => {
    const { user } = open();
    replies(created);
    await answer(user, 'Ana');
    await user.dblClick(send());
    await heading(/Gracias/);
    expect(bodies).toHaveLength(1);
  });

  it('un VALIDATION_ERROR lleva al campo, conserva el resto y permite reenviar', async () => {
    const { user } = open([name, city, mail]);
    replies(
      () =>
        fail(400, 'VALIDATION_ERROR', {
          details: [
            { fieldKey: 'fantasma', code: 'INVALID', message: 'x' },
            { fieldKey: 'ciudad', code: 'INVALID', message: 'x' },
            { fieldKey: 'nombre', code: 'REQUIRED', message: 'x' },
          ],
        }),
      created,
    );
    await answer(user, 'Ana', 'Xela', 'ana@ejemplo.com');
    await user.click(send());

    const first = await screen.findByRole('textbox', { name: /Cómo te llamas/ });
    await waitFor(() => expect(first).toHaveFocus());
    expect(first).toHaveValue('Ana');
    expect(screen.getByText('Escribe tu respuesta.')).toBeInTheDocument();
    expect(window.history.state).toBe(0);
    await user.type(first, ' María');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));

    const second = await screen.findByRole('textbox', { name: /Dónde vives/ });
    expect(second).toHaveValue('Xela');
    expect(second).toHaveAttribute('aria-invalid', 'true');
    await user.type(second, 'ju');
    await user.click(screen.getByRole('button', { name: 'Siguiente' }));
    await user.click(await screen.findByRole('button', { name: 'Siguiente' }));
    await heading(/Listo/);
    await user.click(send());
    await heading(/Gracias/);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toMatchObject({ answers: { nombre: 'Ana María', ciudad: 'Xelaju' } });
  });

  it('un details con otra forma deja un aviso en el mismo paso', async () => {
    const { user } = open();
    replies(() => fail(400, 'VALIDATION_ERROR', { details: { fieldErrors: {} } }));
    await answer(user, 'Ana');
    await user.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent('no pudimos aceptar');
    expect(send()).toBeInTheDocument();
  });

  it('CONSENT_REQUIRED marca la casilla', async () => {
    const { user } = open([name], { consentText: 'Texto' });
    replies(() => fail(400, 'CONSENT_REQUIRED'));
    await answer(user, 'Ana');
    await user.click(dataBox());
    await user.click(send());
    expect(await screen.findByText('Marca esta casilla para poder enviar.')).toBeInTheDocument();
    expect(dataBox()).toHaveFocus();
  });

  it.each([
    [429, 'RATE_LIMITED', { 'Retry-After': '120' }, /2 minutos/],
    [413, 'PAYLOAD_TOO_LARGE', undefined, /demasiado/],
    [500, 'INTERNAL_ERROR', undefined, /nuestro lado/],
  ])('con %i avisa sin perder nada y deja reintentar', async (status, code, headers, text) => {
    const { user } = open();
    replies(() => fail(status, code, {}, headers), created);
    await answer(user, 'Ana');
    await user.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
    expect(bodies).toHaveLength(1);
    expect(leaveWarns()).toBe(true);
    await user.click(send());
    await heading(/Gracias/);
    expect(bodies[1]).toEqual(bodies[0]);
  });

  it('sin red al enviar no queda en pausa ni se envía sola después', async () => {
    const { user } = open();
    replies(() => HttpResponse.error(), created);
    await answer(user, 'Ana');
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => onlineManager.setOnline(false));
    await user.click(send());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos confirmar el envío');
    expect(alert).not.toHaveTextContent(/no se (guardó|envió)/);
    act(() => onlineManager.setOnline(true));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(bodies).toHaveLength(1);
    expect(send()).toBeInTheDocument();
  });

  it('VERSION_NOT_FOUND explica que cambió y ofrece recargar', async () => {
    const { user } = open();
    replies(() => fail(404, 'VERSION_NOT_FOUND'));
    await answer(user, 'Ana');
    await user.click(send());
    expect(await screen.findByRole('alert')).toHaveTextContent('El formulario cambió');
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
  });

  it('tras enviar borra todo, no avisa al salir y «atrás» no reabre', async () => {
    const { user, queryClient } = open([name, city]);
    replies(created);
    await answer(user, 'Ana', 'Xela');
    await user.click(send());
    await heading(/Gracias/);
    expect(screen.queryByRole('button', { name: /Enviar/ })).not.toBeInTheDocument();
    expect(leaveWarns()).toBe(false);
    await waitFor(() => expect(window.history.state).toBe(0));
    await waitFor(() => expect(queryClient.getMutationCache().getAll()).toHaveLength(0));
    act(() => window.history.forward());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('heading', { name: /Gracias/ })).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
  });
});

const finals = [
  [404, 'NOT_FOUND', /No encontramos este formulario/],
  [410, 'FORM_CLOSED', /ya cerró/],
  [410, 'LIMIT_REACHED', /Se llenó el cupo/],
  [410, 'ORG_SUSPENDED', /no disponible/],
] as const;

describe('estados finales', () => {
  it.each(finals)('al cargar, %i %s', async (status, code, title) => {
    server.use(http.get(formUrl, () => fail(status, code)));
    render(<PublicFormApp slug="abc" queryClient={createQueryClient()} />);
    await heading(title);
    expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
    expect(screen.queryByText(/no se envió|suspend/)).not.toBeInTheDocument();
    expect(document.title).toMatch(title);
  });

  it.each(finals)('al enviar, %i %s', async (status, code, title) => {
    const { user } = open();
    replies(() => fail(status, code));
    await answer(user, 'Ana');
    await user.click(send());
    expect(await heading(title)).toHaveFocus();
    expect(screen.getByText('Tu respuesta no se envió.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar' })).not.toBeInTheDocument();
    expect(leaveWarns()).toBe(false);
  });

  it('sin conexión al cargar no se queda en el esqueleto y deja reintentar', async () => {
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    onlineManager.setOnline(false);
    server.use(http.get(formUrl, () => HttpResponse.error()));
    render(<PublicFormApp slug="abc" queryClient={createQueryClient()} />);
    const user = userEvent.setup();
    await heading(/Sin conexión/);
    online.mockReturnValue(true);
    onlineManager.setOnline(true);
    server.use(
      http.get(formUrl, () =>
        HttpResponse.json({ title: 'Encuesta', version: 1, fields: [name] }),
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByRole('textbox')).toBeInTheDocument();
  });
});
