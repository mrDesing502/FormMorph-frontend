import { z } from 'zod';
import { fetchText, parseJson, parseWith } from './client';

const healthSchema = z.object({ status: z.enum(['ok', 'error']), db: z.enum(['up', 'down']) });

export type Health = z.infer<typeof healthSchema>;

/** Ruta relativa: va por proxy porque el backend no le pone CORS. Un 503 también trae cuerpo. */
export async function fetchHealth(signal?: AbortSignal): Promise<Health> {
  const { response, text } = await fetchText('/health', {
    signal: signal ?? null,
    credentials: 'omit',
    cache: 'no-store',
  });
  return parseWith(healthSchema, parseJson(text, response.status));
}
