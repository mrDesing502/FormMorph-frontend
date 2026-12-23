import { ApiError } from '@/api/errors';
import { submitErrorMessage } from '@/lib/form-errors';
import { limitReachedMessage } from '@/lib/limit-error';

export const isGone = (error: unknown) => error instanceof ApiError && error.code === 'NOT_FOUND';

/** Texto del aviso al clonar. El límite dice cuántos formularios caben y cómo liberar espacio. */
export function cloneErrorMessage(error: unknown): string {
  if (isGone(error)) return 'Esa plantilla ya no existe. Actualizamos la lista.';
  return limitReachedMessage(error) ?? submitErrorMessage(error);
}
