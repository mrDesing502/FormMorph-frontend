import { z } from 'zod';
import { ApiError, errorMessage, InvalidResponseError, NetworkError } from '@/api/errors';

const limitSchema = z.object({ max: z.number().int().positive() });

export function exportErrorMessage(error: unknown): string {
  if (error instanceof NetworkError) {
    return 'Se cortó la conexión y no descargamos ningún archivo. Si vuelves a intentarlo, quedará registrada otra exportación.';
  }
  const status =
    error instanceof ApiError || error instanceof InvalidResponseError ? error.status : undefined;
  if (status === 429) {
    const wait = error instanceof ApiError ? error.retryAfter : undefined;
    return wait === undefined
      ? 'Hiciste muchos intentos. Espera un momento y prueba de nuevo.'
      : `Hiciste muchos intentos. Espera ${wait} segundos y prueba de nuevo.`;
  }
  if (!(error instanceof ApiError)) return errorMessage(error);
  if (error.code === 'EXPORT_TOO_LARGE') {
    const details = limitSchema.safeParse(error.details);
    const limit = details.success
      ? ` El máximo es ${details.data.max.toLocaleString('es-GT')}.`
      : '';
    return `Son demasiadas respuestas para un solo archivo.${limit} Elige un filtro guardado para exportar menos.`;
  }
  if (error.code === 'INVALID_SEGMENT') {
    return 'El filtro no funciona con esta versión. Elige otro filtro u otra versión.';
  }
  return errorMessage(error);
}
