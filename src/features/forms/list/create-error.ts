import { submitErrorMessage } from '@/lib/form-errors';
import { limitReachedMessage } from '@/lib/limit-error';

export function createErrorMessage(error: unknown): string {
  return limitReachedMessage(error) ?? submitErrorMessage(error);
}
