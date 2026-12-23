/** Error con el formato del backend: `{ error: { code, message, details? } }`. */
export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: string;
  readonly details: unknown;
  /** Segundos de `Retry-After`; `undefined` si no vino o CORS no la expone. */
  readonly retryAfter: number | undefined;

  constructor(init: {
    status: number;
    code: string;
    message: string;
    details?: unknown;
    retryAfter?: number | undefined;
  }) {
    super(init.message);
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.retryAfter = init.retryAfter;
  }
}

export class NetworkError extends Error {
  override readonly name = 'NetworkError';

  constructor(options?: ErrorOptions) {
    super('No hubo respuesta del servidor', options);
  }
}

/** La respuesta no es JSON o no tiene el formato de error esperado. */
export class InvalidResponseError extends Error {
  override readonly name = 'InvalidResponseError';

  constructor(readonly status: number) {
    super(`Respuesta no válida del servidor (${status})`);
  }
}

/** La respuesta no cumple el esquema. Solo guarda rutas, nunca los datos recibidos. */
export class ContractError extends Error {
  override readonly name = 'ContractError';

  constructor(readonly paths: string[]) {
    super(`La respuesta no cumple el contrato: ${paths.join(', ')}`);
  }
}

export const GENERIC_MESSAGE = 'Algo salió mal. Intenta de nuevo.';
const SERVER_MESSAGE = 'Tuvimos un problema de nuestro lado. Intenta de nuevo en unos minutos.';

export const ERROR_MESSAGES: Readonly<Record<string, string>> = {
  ACCOUNT_CONFLICT: 'Tu cuenta se estaba creando. Intenta de nuevo.',
  ALREADY_MEMBER: 'Ya eres parte de esta organización.',
  ANONYMOUS_FORM: 'Este formulario es anónimo, así que no tiene contactos para exportar.',
  ANONYMOUS_SENSITIVE_FIELD: 'Un formulario anónimo no puede pedir datos sensibles.',
  BAD_REQUEST: 'No pudimos procesar lo que enviaste. Revisa los datos.',
  CONSENT_REQUIRED: 'Necesitamos que aceptes el uso de tus datos.',
  DECRYPTION_FAILED: SERVER_MESSAGE,
  DUPLICATE_FIELD_KEY: 'Hay dos preguntas con el mismo identificador.',
  ENCRYPTION_FAILED: 'No pudimos guardar uno de los datos. Revísalo e intenta de nuevo.',
  EXPORT_TOO_LARGE: 'Son demasiadas respuestas para exportar. Usa un filtro más específico.',
  FIELD_NOT_FOUND: 'No encontramos esa pregunta.',
  FORBIDDEN: 'No tienes permiso para hacer esto.',
  FORBIDDEN_SCOPE: 'Esta clave no tiene permiso para hacer esto.',
  FORM_ARCHIVED: 'Este formulario está archivado y ya no se puede cambiar.',
  FORM_CLOSED: 'Este formulario ya no recibe respuestas.',
  GONE: 'Esto ya no está disponible.',
  INTERNAL_ERROR: SERVER_MESSAGE,
  INVALID_BODY: 'No pudimos leer lo que enviaste. Intenta de nuevo.',
  INVALID_CONDITION: 'Una de las condiciones no es válida. Revisa las preguntas.',
  INVALID_CREDENTIALS: 'El correo, la contraseña o el código no son correctos.',
  INVALID_ORG_STATUS: 'El estado de la organización no permite hacer esto.',
  INVALID_SEGMENT: 'El filtro no es válido. Revísalo.',
  INVITE_EXPIRED: 'Tu invitación venció. Pide una nueva.',
  INVITE_INVALID: 'La invitación no es válida o ya se usó.',
  KEK_UNAVAILABLE: SERVER_MESSAGE,
  LAST_OWNER: 'La organización necesita al menos una persona propietaria.',
  LIMIT_REACHED: 'Se alcanzó el límite permitido.',
  MEMBERSHIP_REVOKED: 'Ya no eres parte de esta organización.',
  METHOD_NOT_ALLOWED: 'Esa acción no está disponible.',
  NOT_FOUND: 'No encontramos lo que buscas.',
  NO_FIELDS: 'Agrega al menos una pregunta antes de publicar.',
  ORG_KEY_MISSING: SERVER_MESSAGE,
  ORG_NOT_ACTIVE: 'La organización todavía no está activa.',
  ORG_REQUEST_PENDING: 'Ya hay una solicitud pendiente con ese correo.',
  ORG_REQUIRED: 'Elige con qué organización quieres entrar.',
  ORG_SUSPENDED: 'La organización está suspendida.',
  OWNER_ALREADY_EXISTS: 'La organización ya tiene una persona propietaria.',
  PAYLOAD_TOO_LARGE: 'Lo que enviaste es demasiado grande.',
  RATE_LIMITED: 'Hiciste muchos intentos. Espera un momento y prueba de nuevo.',
  UNAUTHORIZED: 'Tu sesión venció. Vuelve a entrar.',
  VALIDATION_ERROR: 'Revisa los datos marcados.',
  VERSION_CONFLICT: 'Alguien publicó cambios al mismo tiempo. Intenta de nuevo.',
  VERSION_NOT_FOUND: 'No encontramos esa versión.',
};

/** Texto para la persona. Se decide por `code`, nunca por `message`. */
export function errorMessage(error: unknown): string {
  if (error instanceof NetworkError) return 'No hay conexión. Revisa tu internet e intenta de nuevo.';
  if (error instanceof ApiError && Object.hasOwn(ERROR_MESSAGES, error.code)) {
    return ERROR_MESSAGES[error.code] ?? GENERIC_MESSAGE;
  }
  return GENERIC_MESSAGE;
}
