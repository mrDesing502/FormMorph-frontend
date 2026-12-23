import { describe, expect, it } from 'vitest';
import { ApiError, ERROR_MESSAGES, errorMessage, GENERIC_MESSAGE, NetworkError } from '@/api/errors';

// Todos los `code` de FormMorph-backend/src.
const BACKEND_CODES = `ACCOUNT_CONFLICT ALREADY_MEMBER ANONYMOUS_FORM ANONYMOUS_SENSITIVE_FIELD
BAD_REQUEST CONSENT_REQUIRED DECRYPTION_FAILED DUPLICATE_FIELD_KEY ENCRYPTION_FAILED EXPORT_TOO_LARGE
FIELD_NOT_FOUND FORBIDDEN FORBIDDEN_SCOPE FORM_ARCHIVED FORM_CLOSED GONE INTERNAL_ERROR INVALID_BODY
INVALID_CONDITION INVALID_CREDENTIALS INVALID_ORG_STATUS INVALID_SEGMENT INVITE_EXPIRED INVITE_INVALID
KEK_UNAVAILABLE LAST_OWNER LIMIT_REACHED MEMBERSHIP_REVOKED METHOD_NOT_ALLOWED NOT_FOUND NO_FIELDS
ORG_KEY_MISSING ORG_NOT_ACTIVE ORG_REQUEST_PENDING ORG_REQUIRED ORG_SUSPENDED OWNER_ALREADY_EXISTS
PAYLOAD_TOO_LARGE RATE_LIMITED UNAUTHORIZED VALIDATION_ERROR VERSION_CONFLICT VERSION_NOT_FOUND`.split(
  /\s+/,
);

describe('mensajes de error', () => {
  it('cubre todos los códigos del backend', () => {
    expect(Object.keys(ERROR_MESSAGES).sort()).toEqual([...BACKEND_CODES].sort());
  });

  it('decide por code, nunca por message', () => {
    const error = new ApiError({ status: 409, code: 'LAST_OWNER', message: 'otra cosa' });
    expect(errorMessage(error)).toBe(ERROR_MESSAGES.LAST_OWNER);
  });

  it('usa el genérico para lo desconocido, sin leer el prototipo', () => {
    for (const code of ['NUEVO', 'constructor']) {
      expect(errorMessage(new ApiError({ status: 400, code, message: 'x' }))).toBe(GENERIC_MESSAGE);
    }
    expect(errorMessage(new Error('boom'))).toBe(GENERIC_MESSAGE);
    expect(errorMessage(new NetworkError())).toMatch(/conexión/);
  });
});
