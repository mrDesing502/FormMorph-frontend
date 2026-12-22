import { InfiniteQueryObserver, QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { endpoints } from '@/api/endpoints';
import { ApiError, ContractError, InvalidResponseError, NetworkError } from '@/api/errors';
import { createQueryClient, cursorQueryOptions, retryDelay, shouldRetry } from '@/api/query-client';
import { API, server } from './helpers';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const apiError = (status: number, retryAfter?: number) =>
  new ApiError({ status, code: 'X', message: 'x', retryAfter });

describe('reintentos', () => {
  it('no reintenta 4xx ni respuestas fuera de contrato', () => {
    for (const status of [400, 401, 403, 404, 409, 410]) {
      expect(shouldRetry(0, apiError(status))).toBe(false);
    }
    expect(shouldRetry(0, new ContractError([]))).toBe(false);
    expect(shouldRetry(0, new InvalidResponseError(404))).toBe(false);
  });

  it('429: una vez y solo si sabe cuánto esperar (hasta 60 s)', () => {
    expect(shouldRetry(0, apiError(429, 5))).toBe(true);
    expect(shouldRetry(1, apiError(429, 5))).toBe(false);
    expect(shouldRetry(0, apiError(429))).toBe(false);
    expect(shouldRetry(0, apiError(429, 3600))).toBe(false);
    expect(retryDelay(0, apiError(429, 5))).toBe(5000);
    expect(retryDelay(0, apiError(503, 3600))).toBe(60_000);
  });

  it('reintenta hasta 2 veces red y 5xx', () => {
    for (const error of [new NetworkError(), apiError(500), new InvalidResponseError(502)]) {
      expect(shouldRetry(1, error)).toBe(true);
      expect(shouldRetry(2, error)).toBe(false);
    }
  });

  it('las mutaciones no se reintentan', () => {
    const client = createQueryClient();
    expect(client).toBeInstanceOf(QueryClient);
    expect(client.getDefaultOptions().mutations?.retry).toBe(false);
    expect(client.getDefaultOptions().queries?.retry).toBe(shouldRetry);
  });
});

describe('paginación por cursor', () => {
  it('sigue nextCursor y limita a 100', async () => {
    const searches: string[] = [];
    server.use(
      http.get(`${API}/forms`, ({ request }) => {
        const url = new URL(request.url);
        searches.push(url.search);
        return url.searchParams.has('cursor')
          ? HttpResponse.json({ items: ['b'], nextCursor: null })
          : HttpResponse.json({ items: ['a'], nextCursor: 'c1' });
      }),
    );
    const observer = new InfiniteQueryObserver(
      createQueryClient(),
      cursorQueryOptions({
        queryKey: ['forms'],
        endpoint: endpoints.listForms,
        item: z.string(),
        limit: 500,
      }),
    );
    const unsubscribe = observer.subscribe(() => {});
    await observer.refetch();
    expect(observer.getCurrentResult().hasNextPage).toBe(true);
    const result = await observer.fetchNextPage();
    expect(result.data?.pages.flatMap((page) => page.items)).toEqual(['a', 'b']);
    expect(result.hasNextPage).toBe(false);
    expect(searches).toEqual(['?limit=100', '?limit=100&cursor=c1']);
    unsubscribe();
  });
});
