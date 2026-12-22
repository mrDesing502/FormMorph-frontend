import { describe, expect, it } from 'vitest';
import { ApiError, NetworkError } from '@/api/errors';
import { invalidFields, submitErrorMessage } from '@/lib/form-errors';

const api = (status: number, code: string, extra = {}) =>
  new ApiError({ status, code, message: 'x', ...extra });

describe('errores de formulario', () => {
  it('devuelve solo los campos que el formulario conoce', () => {
    const details = { formErrors: [], fieldErrors: { email: ['Invalid'], otro: ['x'] } };
    expect(invalidFields(api(400, 'VALIDATION_ERROR', { details }), ['email', 'name'])).toEqual(['email']);
    expect(invalidFields(api(400, 'BAD_REQUEST', { details }), ['email'])).toEqual([]);
    expect(invalidFields(api(400, 'VALIDATION_ERROR'), ['email'])).toEqual([]);
  });

  it.each([
    [30, 'en 1 minuto.'],
    [61, 'en 2 minutos.'],
    [undefined, 'Espera un momento'],
  ])('con Retry-After %s', (retryAfter, text) => {
    expect(submitErrorMessage(api(429, 'RATE_LIMITED', { retryAfter }))).toContain(text);
  });

  it('otros errores usan el mapa común', () => {
    expect(submitErrorMessage(new NetworkError())).toContain('No hay conexión');
  });
});
