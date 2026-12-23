import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiRequest, apiRequestText } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError, ContractError, InvalidResponseError, NetworkError } from '@/api/errors';
import { sessions } from '@/lib/session';
import { API, orgToken, platformToken, server } from './helpers';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
beforeEach(() => {
  sessions.clear('org');
  sessions.clear('platform');
});
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const failure = (status: number, code: string, details?: unknown, headers?: HeadersInit) =>
  HttpResponse.json(
    { error: { code, message: 'texto del servidor', ...(details ? { details } : {}) } },
    headers ? { status, headers } : { status },
  );

const caught = (promise: Promise<unknown>) =>
  promise.then(
    () => expect.unreachable(),
    (error: unknown) => error,
  );

describe('éxito', () => {
  it('manda JSON y token, omite query undefined y valida con Zod', async () => {
    sessions.start('org', orgToken());
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const seen: Request[] = [];
    server.use(
      http.get(`${API}/forms`, ({ request }) => {
        seen.push(request);
        return HttpResponse.json({ items: [], nextCursor: null });
      }),
    );
    const data = await apiRequest(endpoints.listForms, {
      query: { limit: 10, cursor: undefined },
      schema: z.object({ items: z.array(z.unknown()), nextCursor: z.string().nullable() }),
    });
    expect(data).toEqual({ items: [], nextCursor: null });
    expect(seen.map((r) => new URL(r.url).search)).toEqual(['?limit=10']);
    expect(seen[0]?.headers.get('authorization')).toBe(`Bearer ${orgToken()}`);
    expect(fetchSpy.mock.calls[0]?.[1]).toMatchObject({ credentials: 'omit', cache: 'no-store' });
    fetchSpy.mockRestore();
  });

  it('manda el cuerpo como JSON y codifica los parámetros', async () => {
    let body: unknown;
    let url = '';
    server.use(
      http.post(`${API}/public/forms/:slug/responses`, async ({ request }) => {
        url = request.url;
        body = await request.json();
        return HttpResponse.json({ id: 'r1' }, { status: 201 });
      }),
    );
    await apiRequest(endpoints.submitResponse, { params: { slug: 'a b/c?d' }, body: { x: 1 } });
    expect(url).toBe(`${API}/public/forms/a%20b%2Fc%3Fd/responses`);
    expect(body).toEqual({ x: 1 });
  });

  it.each(['', '.', '..'])('rechaza el parámetro de ruta "%s"', async (id) => {
    await expect(apiRequest(endpoints.getForm, { params: { id } })).rejects.toThrow(/id/);
  });

  it('204 devuelve undefined', async () => {
    server.use(http.delete(`${API}/members/u2`, () => new HttpResponse(null, { status: 204 })));
    await expect(
      apiRequest(endpoints.removeMember, { params: { userId: 'u2' } }),
    ).resolves.toBeUndefined();
  });

  it('devuelve texto (CSV)', async () => {
    server.use(
      http.post(
        `${API}/forms/f1/exports/contacts`,
        () => new HttpResponse('"id"\r\n', { headers: { 'Content-Type': 'text/csv' } }),
      ),
    );
    await expect(
      apiRequestText(endpoints.exportContacts, { params: { id: 'f1' }, body: {} }),
    ).resolves.toBe('"id"\r\n');
  });
});

describe('ámbitos de sesión', () => {
  it('no manda el token en endpoints públicos ni cruza ámbitos', async () => {
    sessions.start('org', orgToken());
    const headers: (string | null)[] = [];
    const record = ({ request }: { request: Request }) => {
      headers.push(request.headers.get('authorization'));
      return HttpResponse.json({});
    };
    server.use(http.get(`${API}/public/forms/s`, record), http.get(`${API}/platform/stats`, record));
    await apiRequest(endpoints.getPublicForm, { params: { slug: 's' } });
    await apiRequest(endpoints.platformStats);
    sessions.start('platform', platformToken());
    await apiRequest(endpoints.platformStats);
    expect(headers).toEqual([null, null, `Bearer ${platformToken()}`]);
  });

  it('un 401 autenticado vence solo esa sesión y avisa', async () => {
    sessions.start('org', orgToken());
    sessions.start('platform', platformToken());
    const listener = vi.fn();
    const unsubscribe = sessions.subscribe(listener);
    server.use(http.get(`${API}/forms`, () => failure(401, 'UNAUTHORIZED')));

    const error = await caught(apiRequest(endpoints.listForms));
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
    expect(sessions.get('org').status).toBe('expired');
    expect(sessions.get('platform').status).toBe('active');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('un 401 de login no marca nada', async () => {
    sessions.start('org', orgToken());
    server.use(http.post(`${API}/auth/login`, () => failure(401, 'INVALID_CREDENTIALS')));
    await caught(apiRequest(endpoints.orgLogin, { body: {} }));
    expect(sessions.get('org').status).toBe('active');
  });
});

describe('errores', () => {
  it('400 con detalles', async () => {
    const details = { fieldErrors: { email: ['Invalid'] }, formErrors: [] };
    server.use(http.post(`${API}/org-requests`, () => failure(400, 'VALIDATION_ERROR', details)));
    const error = await caught(apiRequest(endpoints.createOrgRequest, { body: {} }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 400, code: 'VALIDATION_ERROR', details });
  });

  it.each([
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'VERSION_CONFLICT'],
    [410, 'FORM_CLOSED'],
  ])('%i %s', async (status, code) => {
    server.use(http.get(`${API}/forms/f1`, () => failure(status, code)));
    const error = await caught(apiRequest(endpoints.getForm, { params: { id: 'f1' } }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, code, message: 'texto del servidor' });
  });

  it('429 con Retry-After', async () => {
    server.use(
      http.post(`${API}/auth/login`, () =>
        failure(429, 'RATE_LIMITED', undefined, { 'Retry-After': '42' }),
      ),
    );
    const error = await caught(apiRequest(endpoints.orgLogin, { body: {} }));
    expect(error).toMatchObject({ status: 429, code: 'RATE_LIMITED', retryAfter: 42 });
  });

  it('429 sin cabecera legible deja retryAfter sin definir', async () => {
    server.use(http.post(`${API}/auth/login`, () => failure(429, 'RATE_LIMITED')));
    const error = await caught(apiRequest(endpoints.orgLogin, { body: {} }));
    expect((error as ApiError).retryAfter).toBeUndefined();
  });

  it('sin red', async () => {
    server.use(http.get(`${API}/forms`, () => HttpResponse.error()));
    expect(await caught(apiRequest(endpoints.listForms))).toBeInstanceOf(NetworkError);
  });

  it('una petición abortada no es un error de red', async () => {
    server.use(http.get(`${API}/forms`, () => HttpResponse.json({})));
    const controller = new AbortController();
    controller.abort();
    const error = await caught(apiRequest(endpoints.listForms, { signal: controller.signal }));
    expect(error).not.toBeInstanceOf(NetworkError);
    expect(error).toMatchObject({ name: 'AbortError' });
  });

  it.each([200, 502])('respuesta %i que no es JSON', async (status) => {
    server.use(http.get(`${API}/forms`, () => new HttpResponse('<html>', { status })));
    const error = await caught(apiRequest(endpoints.listForms));
    expect(error).toBeInstanceOf(InvalidResponseError);
    expect(error).toMatchObject({ status });
  });

  it('respuesta que no cumple el esquema', async () => {
    server.use(http.get(`${API}/forms`, () => HttpResponse.json({ items: 1 })));
    const error = await caught(
      apiRequest(endpoints.listForms, { schema: z.object({ items: z.array(z.string()) }) }),
    );
    expect(error).toBeInstanceOf(ContractError);
  });
});

it('no sigue redirecciones: el cuerpo podría acabar en otro origen', async () => {
  const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(HttpResponse.json({}));
  try {
    await apiRequest(endpoints.orgLogin, { body: { email: 'a@b.co' } });
    expect(spy.mock.calls[0]?.[1]).toMatchObject({ redirect: 'error', credentials: 'omit' });
  } finally {
    spy.mockRestore();
  }
});
