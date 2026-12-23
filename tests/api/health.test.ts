import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ContractError, InvalidResponseError, NetworkError } from '@/api/errors';
import { fetchHealth } from '@/api/health';
import { server } from './helpers';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const url = () => new URL('/health', location.origin).href;

describe('GET /health', () => {
  it.each([
    [200, { status: 'ok', db: 'up' }],
    [503, { status: 'error', db: 'down' }],
  ])('%i', async (status, body) => {
    server.use(http.get(url(), () => HttpResponse.json(body, { status })));
    await expect(fetchHealth()).resolves.toEqual(body);
  });

  it('falla si no es JSON, no cumple el esquema o no hay red', async () => {
    server.use(http.get(url(), () => new HttpResponse('<html>')));
    await expect(fetchHealth()).rejects.toBeInstanceOf(InvalidResponseError);
    server.use(http.get(url(), () => HttpResponse.json({ status: 'meh' })));
    await expect(fetchHealth()).rejects.toBeInstanceOf(ContractError);
    server.use(http.get(url(), () => HttpResponse.error()));
    await expect(fetchHealth()).rejects.toBeInstanceOf(NetworkError);
  });
});
