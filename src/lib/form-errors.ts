import { z } from 'zod';
import { ApiError, errorMessage } from '@/api/errors';

const detailsSchema = z.object({ fieldErrors: z.record(z.string(), z.unknown()) });

/**
 * Campos de un `VALIDATION_ERROR` que existen en el formulario. Solo los nombres: el texto del
 * backend puede venir en inglés, así que cada pantalla pone el suyo.
 */
export function invalidFields<Name extends string>(error: unknown, names: readonly Name[]): Name[] {
  if (!(error instanceof ApiError) || error.code !== 'VALIDATION_ERROR') return [];
  const details = detailsSchema.safeParse(error.details);
  if (!details.success) return [];
  return names.filter((name) => Object.hasOwn(details.data.fieldErrors, name));
}

/** Como `errorMessage`, pero un 429 dice cuánto esperar si el backend lo indicó. */
export function submitErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError) || error.status !== 429 || !error.retryAfter) {
    return errorMessage(error);
  }
  const minutes = Math.ceil(error.retryAfter / 60);
  return `Hiciste muchos intentos. Prueba de nuevo en ${minutes === 1 ? '1 minuto' : `${minutes} minutos`}.`;
}
