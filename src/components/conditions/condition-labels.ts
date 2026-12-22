import type { Op } from '@/lib/conditions';
import type { FieldDef } from '@/lib/form-schema';
import type { RuleIssue } from './condition-draft';

type Labels = Record<Op, string>;

const TEXT: Labels = {
  eq: 'es',
  neq: 'no es',
  in: 'es alguna de',
  gt: 'es mayor que',
  gte: 'es mayor o igual que',
  lt: 'es menor que',
  lte: 'es menor o igual que',
  answered: 'tiene respuesta',
};
const NUMBER: Labels = {
  ...TEXT,
  eq: 'es igual a',
  neq: 'es distinto de',
  in: 'es alguno de',
};
const DATE: Labels = {
  ...TEXT,
  gt: 'es después de',
  gte: 'es ese día o después',
  lt: 'es antes de',
  lte: 'es ese día o antes',
};
const MULTI: Labels = {
  ...TEXT,
  eq: 'incluye',
  neq: 'no incluye',
  in: 'incluye alguna de',
};

export function operatorLabel(field: FieldDef | undefined, op: Op): string {
  switch (field?.type) {
    case 'number':
    case 'scale':
    case 'nps':
      return NUMBER[op];
    case 'date':
      return DATE[op];
    case 'multi_choice':
      return MULTI[op];
    default:
      return TEXT[op];
  }
}

export const ISSUE_MESSAGES: Record<RuleIssue, string> = {
  no_field: 'Elige una pregunta.',
  missing_field: 'Esta pregunta ya no está disponible. Elige otra o quita la regla.',
  no_operator: 'Elige una comparación.',
  bad_operator: 'Esa comparación no sirve para esta pregunta. Elige otra.',
  no_value: 'Completa el valor.',
  missing_option: 'Una opción elegida ya no existe. Cámbiala o quita la regla.',
  bad_value: 'El valor no sirve para esta pregunta. Cámbialo.',
};
