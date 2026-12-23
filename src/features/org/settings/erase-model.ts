export type EraseKind = 'email' | 'phone';

export const KIND_LABEL: Record<EraseKind, string> = { email: 'correo', phone: 'teléfono' };

export const MAX_LENGTH: Record<EraseKind, number> = { email: 254, phone: 40 };

/** Igual que el índice del backend (`shared/crypto/blind-index.ts`). */
export function normalize(kind: EraseKind, value: string): string {
  if (kind === 'email') return value.replace(/\s+/g, '').toLowerCase();
  const digits = value.replace(/\D/g, '');
  return digits.length === 8 ? `502${digits}` : digits;
}

export function validate(kind: EraseKind, value: string): string | undefined {
  const text = value.trim();
  if (text.length > MAX_LENGTH[kind]) {
    return `El ${KIND_LABEL[kind]} admite hasta ${MAX_LENGTH[kind]} caracteres.`;
  }
  if (kind === 'email') {
    return /^[^@]+@[^@]+$/.test(normalize(kind, text))
      ? undefined
      : 'Escribe el correo completo, por ejemplo ana@correo.com.';
  }
  return /^[\d\s+().-]+$/.test(text) && text.replace(/\D/g, '').length >= 8
    ? undefined
    : 'Escribe un teléfono de al menos 8 dígitos, sin letras.';
}
