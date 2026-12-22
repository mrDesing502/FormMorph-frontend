/** La `fieldKey` es la cabecera del CSV exportado: debe poder leerse. */
import { FIELD_KEY_PATTERN, MAX_FIELD_KEY, type Condition, type FieldDef } from './form-schema';

const SUFFIX_LENGTH = 4;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const FALLBACK = 'pregunta';

function slug(label: string): string {
  return (
    label
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^[^a-z]+/, '')
      .slice(0, MAX_FIELD_KEY - SUFFIX_LENGTH - 1)
      .replace(/_+$/, '') || FALLBACK
  );
}

const suffix = () =>
  Array.from(
    crypto.getRandomValues(new Uint32Array(SUFFIX_LENGTH)),
    (n) => ALPHABET[n % ALPHABET.length],
  ).join('');

/**
 * Clave nueva y legible. El sufijo aleatorio evita reutilizar por accidente la de una pregunta
 * borrada que ya se publicó.
 */
export function newFieldKey(existing: Iterable<string>, label = ''): string {
  const used = new Set(existing);
  const stem = slug(label);
  let key: string;
  do key = `${stem}_${suffix()}`;
  while (used.has(key));
  return key;
}

function renameIn(condition: Condition, from: string, to: string): Condition {
  if ('all' in condition) return { all: condition.all.map((child) => renameIn(child, from, to)) };
  if ('any' in condition) return { any: condition.any.map((child) => renameIn(child, from, to)) };
  return condition.fieldKey === from ? { ...condition, fieldKey: to } : condition;
}

/** Cambia la clave y sus referencias. Solo para preguntas que nunca se han publicado. */
export function renameFieldKey(
  fields: readonly FieldDef[],
  from: string,
  to: string,
): FieldDef[] {
  if (from === to) return [...fields];
  if (!FIELD_KEY_PATTERN.test(to)) throw new Error('fieldKey inválido');
  if (fields.some((field) => field.fieldKey === to)) throw new Error('fieldKey repetido');
  return fields.map((field) => ({
    ...field,
    fieldKey: field.fieldKey === from ? to : field.fieldKey,
    ...(field.visibleIf && { visibleIf: renameIn(field.visibleIf, from, to) }),
    ...(field.requiredIf && { requiredIf: renameIn(field.requiredIf, from, to) }),
  }));
}
