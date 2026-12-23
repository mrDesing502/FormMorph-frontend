/** Mínimo y máximo de número y escala, desde el texto que se escribe. */
export type Bound = 'min' | 'max';
export type BoundTexts = Partial<Record<Bound, string>>;

const NUMBER = /^-?\d+(\.\d+)?$/;

/** `undefined` si está vacío; `NaN` si todavía no es un número. */
export function parseBound(text: string): number | undefined {
  const value = text.trim();
  if (!value) return undefined;
  return NUMBER.test(value) ? Number(value) : Number.NaN;
}
