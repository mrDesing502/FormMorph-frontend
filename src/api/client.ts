import { z } from 'zod';
import { env } from '@/config/env';
import { sessions } from '@/lib/session';
import { buildPath, type Endpoint, type PathParam } from './endpoints';
import { ApiError, ContractError, InvalidResponseError, NetworkError } from './errors';

export type Query = Record<string, string | number | boolean | undefined>;

interface BaseOptions {
  query?: Query;
  body?: unknown;
  signal?: AbortSignal;
}

type Params<Path extends string> = [PathParam<Path>] extends [never]
  ? { params?: undefined }
  : { params: Record<PathParam<Path>, string | number> };

/** Las opciones son obligatorias solo si la ruta tiene parámetros. */
type Args<Path extends string, Extra> = [PathParam<Path>] extends [never]
  ? [options?: BaseOptions & Params<Path> & Extra]
  : [options: BaseOptions & Params<Path> & Extra];

type LooseOptions = BaseOptions & { params?: Record<string, string | number> | undefined };

const errorSchema = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});

export function parseWith<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  throw new ContractError(result.error.issues.map((issue) => issue.path.join('.') || '(raíz)'));
}

/** `fetch` y lectura del cuerpo. Una petición abortada conserva su error original. */
export async function fetchText(
  url: string,
  init: RequestInit,
): Promise<{ response: Response; text: string }> {
  try {
    const response = await fetch(url, init);
    return { response, text: await response.text() };
  } catch (error) {
    if (init.signal?.aborted) throw error;
    throw new NetworkError({ cause: error });
  }
}

export function parseJson(text: string, status: number): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new InvalidResponseError(status);
  }
}

function toApiError(response: Response, text: string): Error {
  const parsed = errorSchema.safeParse(parseJson(text, response.status));
  if (!parsed.success) return new InvalidResponseError(response.status);
  const retryAfter = response.headers.get('Retry-After');
  return new ApiError({
    status: response.status,
    ...parsed.data.error,
    retryAfter: retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : undefined,
  });
}

async function send(
  endpoint: Endpoint,
  { params, query = {}, body, signal }: LooseOptions,
): Promise<{ status: number; text: string; disposition: string | null }> {
  const url = new URL(`${env.VITE_API_URL}/v1${buildPath(endpoint.path, params)}`);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  const { scope } = endpoint;
  const token = scope === 'public' ? undefined : sessions.getToken(scope);
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const { response, text } = await fetchText(url.href, {
    method: endpoint.method,
    headers,
    body: body === undefined ? null : JSON.stringify(body),
    signal: signal ?? null,
    credentials: 'omit',
    // Un 307/308 reenviaría el cuerpo (contraseñas, respuestas) a otro origen.
    redirect: 'error',
    cache: 'no-store',
  });

  if (response.ok) {
    const disposition = response.headers.get('Content-Disposition');
    return { status: response.status, text, disposition };
  }
  // Solo vence la sesión cuyo token se envió: un login fallido no manda ninguno.
  if (response.status === 401 && scope !== 'public' && token) sessions.expire(scope, token);
  const error = toApiError(response, text);
  if (scope === 'org' && token && error instanceof ApiError && error.code === 'MEMBERSHIP_REVOKED') {
    sessions.revoke(token);
  }
  throw error;
}

/** Petición JSON a `/v1`. Un 204 devuelve `undefined`. */
export async function apiRequest<Path extends string, T = unknown>(
  endpoint: Endpoint<Path>,
  ...[options]: Args<Path, { schema?: z.ZodType<T> }>
): Promise<T> {
  const loose: LooseOptions & { schema?: z.ZodType<T> } = options ?? {};
  const { status, text } = await send(endpoint, loose);
  const data = status === 204 ? undefined : parseJson(text, status);
  return loose.schema ? parseWith(loose.schema, data) : (data as T);
}

/** Para respuestas de texto, como el CSV de exportación. */
export async function apiRequestText<Path extends string>(
  endpoint: Endpoint<Path>,
  ...[options]: Args<Path, unknown>
): Promise<string> {
  return (await send(endpoint, options ?? {})).text;
}

/** Un archivo de texto con su `Content-Disposition` (`null` si no vino o CORS no la expone). */
export async function apiRequestFile<Path extends string>(
  endpoint: Endpoint<Path>,
  ...[options]: Args<Path, unknown>
): Promise<{ text: string; disposition: string | null }> {
  const { text, disposition } = await send(endpoint, options ?? {});
  return { text, disposition };
}
