/** Réplica de `validateSubmission` del backend. Los errores nunca repiten el valor recibido. */
import { evaluate, isEmpty } from './conditions';
import type { FieldDef } from './form-schema';

export type Answers = Record<string, unknown>;

export interface AnswerError {
  fieldKey: string;
  code: 'REQUIRED' | 'INVALID';
}

export type AnswersResult = { ok: true; answers: Answers } | { ok: false; errors: AnswerError[] };

// En el orden de los campos: las condiciones solo miran respuestas anteriores ya filtradas.
function walk(fields: readonly FieldDef[], raw: Answers) {
  const visible: FieldDef[] = [];
  const accepted: Answers = {};
  const missing = new Set<string>();
  for (const field of fields) {
    const { fieldKey, required, visibleIf, requiredIf } = field;
    if (visibleIf && !evaluate(visibleIf, accepted)) continue;
    visible.push(field);
    const value = Object.hasOwn(raw, fieldKey) ? raw[fieldKey] : undefined;
    if (!isEmpty(value)) accepted[fieldKey] = value;
    else if (required || (requiredIf && evaluate(requiredIf, accepted))) missing.add(fieldKey);
  }
  return { visible, accepted, missing };
}

/** Campos que se muestran con esas respuestas. */
export function visibleFields(fields: readonly FieldDef[], answers: Answers): FieldDef[] {
  return walk(fields, answers).visible;
}

// El formato `email` completo de ajv-formats 3, el que usa el backend.
const EMAIL =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isDate(value: string): boolean {
  const match = DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const last = month === 2 && leap ? 29 : (DAYS[month - 1] ?? 0);
  return day >= 1 && day <= last;
}

const isNumberIn = (value: unknown, min = -Infinity, max = Infinity): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function isValid(field: FieldDef, value: unknown): boolean {
  switch (field.type) {
    case 'short_text':
    case 'long_text':
    case 'phone':
      return typeof value === 'string';
    case 'email':
      return typeof value === 'string' && EMAIL.test(value);
    case 'date':
      return typeof value === 'string' && isDate(value);
    case 'yes_no':
      return typeof value === 'boolean';
    case 'number':
      return isNumberIn(value, field.min, field.max);
    case 'scale':
      return Number.isInteger(value) && isNumberIn(value, field.min, field.max);
    case 'nps':
      return Number.isInteger(value) && isNumberIn(value, 0, 10);
    case 'single_choice':
      return typeof value === 'string' && field.options.includes(value);
    case 'multi_choice':
      return (
        Array.isArray(value) &&
        value.every((item) => typeof item === 'string' && field.options.includes(item)) &&
        new Set(value).size === value.length
      );
  }
}

export function validateAnswers(fields: readonly FieldDef[], answers: Answers): AnswersResult {
  const { visible, accepted, missing } = walk(fields, answers);
  const errors = visible.flatMap((field): AnswerError[] => {
    const { fieldKey } = field;
    if (missing.has(fieldKey)) return [{ fieldKey, code: 'REQUIRED' }];
    if (!Object.hasOwn(accepted, fieldKey) || isValid(field, accepted[fieldKey])) return [];
    return [{ fieldKey, code: 'INVALID' }];
  });
  return errors.length > 0 ? { ok: false, errors } : { ok: true, answers: accepted };
}
