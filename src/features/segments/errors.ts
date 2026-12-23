import { ApiError, errorMessage } from '@/api/errors';
import type { FieldDef } from '@/lib/form-schema';

function target(details: unknown): string | undefined {
  if (typeof details !== 'object' || details === null || !('target' in details)) return undefined;
  return typeof details.target === 'string' ? details.target : undefined;
}

/** Texto de un error al contar o guardar; `INVALID_SEGMENT` nombra la pregunta si la API la dice. */
export function segmentErrorMessage(error: unknown, fields: readonly FieldDef[]): string {
  if (error instanceof ApiError && error.code === 'INVALID_SEGMENT') {
    const key = target(error.details);
    if (key !== undefined) {
      const label = fields.find((field) => field.fieldKey === key)?.label ?? key;
      return `La pregunta “${label}” no se puede usar en este filtro. Cambia o quita esa regla.`;
    }
  }
  return errorMessage(error);
}
