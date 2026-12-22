import { infiniteQueryOptions, QueryClient, type QueryKey } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest, type Query } from './client';
import type { Endpoint, PathParam } from './endpoints';
import { ApiError, InvalidResponseError, NetworkError } from './errors';

export const MAX_PAGE_SIZE = 100;
const MAX_RETRIES = 2;
const MAX_RATE_LIMIT_WAIT_S = 60;

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status === 429) {
    const { retryAfter } = error;
    return failureCount < 1 && retryAfter !== undefined && retryAfter <= MAX_RATE_LIMIT_WAIT_S;
  }
  const transient =
    error instanceof NetworkError ||
    ((error instanceof ApiError || error instanceof InvalidResponseError) && error.status >= 500);
  return transient && failureCount < MAX_RETRIES;
}

export function retryDelay(failureCount: number, error: unknown): number {
  if (error instanceof ApiError && error.retryAfter !== undefined) {
    return Math.min(error.retryAfter, MAX_RATE_LIMIT_WAIT_S) * 1000;
  }
  return Math.min(1000 * 2 ** failureCount, 8000);
}

/** Caché solo en memoria: no se persiste nada. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: shouldRetry, retryDelay },
      mutations: { retry: false },
    },
  });
}

export function pageSchema<T>(item: z.ZodType<T>) {
  return z.object({ items: z.array(item), nextCursor: z.string().nullable() });
}

/** Opciones para `useInfiniteQuery` sobre listas `{ items, nextCursor }`. */
export function cursorQueryOptions<Path extends string, T>({
  queryKey,
  endpoint,
  item,
  params,
  query,
  limit,
}: {
  queryKey: QueryKey;
  endpoint: Endpoint<Path>;
  item: z.ZodType<T>;
  query?: Query;
  limit?: number;
} & ([PathParam<Path>] extends [never]
  ? { params?: undefined }
  : { params: Record<PathParam<Path>, string | number> })) {
  const schema = pageSchema(item);
  const size =
    limit === undefined ? undefined : Math.min(Math.max(Math.trunc(limit), 1), MAX_PAGE_SIZE);
  return infiniteQueryOptions({
    queryKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      // La ruta es genérica aquí: `params` ya se comprobó en la firma de arriba.
      apiRequest(endpoint as Endpoint, {
        params: params as undefined,
        query: { ...query, limit: size, cursor: pageParam ?? undefined },
        signal,
        schema,
      }),
    getNextPageParam: (last) => last.nextCursor,
  });
}
