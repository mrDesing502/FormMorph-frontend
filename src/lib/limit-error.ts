import { z } from 'zod';
import { ApiError } from '@/api/errors';

const limitSchema = z.object({ maxForms: z.number().int().nonnegative() });

/** Aviso de `LIMIT_REACHED` al crear o clonar; `undefined` si el error es otro. */
export function limitReachedMessage(error: unknown): string | undefined {
  if (!(error instanceof ApiError) || error.code !== 'LIMIT_REACHED') return undefined;
  const details = limitSchema.safeParse(error.details);
  const max = details.success ? ` (${details.data.maxForms})` : '';
  return `Tu organización llegó al máximo de formularios${max}. Archiva uno para liberar espacio.`;
}
