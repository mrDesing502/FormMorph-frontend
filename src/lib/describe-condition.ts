/** Una condición contada en español, con los textos de las preguntas. */
import { formatDate } from './dates';
import type { Condition, ConditionScalar, FieldDef } from './form-schema';

type Leaf = Extract<Condition, { fieldKey: string }>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const COMPARISONS = {
  gt: { plain: 'es mayor que', date: 'es después del' },
  gte: { plain: 'es mayor o igual que', date: 'es a partir del' },
  lt: { plain: 'es menor que', date: 'es antes del' },
  lte: { plain: 'es menor o igual que', date: 'es hasta el' },
} as const;

function formatValue(value: ConditionScalar, field: FieldDef | undefined): string {
  if (typeof value === 'boolean') return value ? 'Sí' : 'No';
  if (typeof value === 'number') return String(value);
  // Al mediodía UTC el día es el mismo en Guatemala.
  if (field?.type === 'date' && ISO_DATE.test(value)) return formatDate(`${value}T12:00:00Z`);
  return `“${value}”`;
}

// La lista va entre paréntesis para no confundirse con el «y» / «o» del grupo.
function formatList(values: readonly ConditionScalar[], field: FieldDef | undefined): string {
  const items = values.map((value) => formatValue(value, field));
  const last = items.pop();
  return `(${items.join(', ')} o ${last})`;
}

function describeLeaf(leaf: Leaf, fields: readonly FieldDef[]): string {
  const field = fields.find((item) => item.fieldKey === leaf.fieldKey);
  const subject = field
    ? `“${field.label}”`
    : `una pregunta que ya no existe (${leaf.fieldKey})`;
  // En opción múltiple `eq` significa «contiene».
  const multi = field?.type === 'multi_choice';

  switch (leaf.op) {
    case 'answered':
      return `${subject} tiene respuesta`;
    case 'eq':
      return `${subject} ${multi ? 'incluye' : 'es'} ${formatValue(leaf.value, field)}`;
    case 'neq':
      return `${subject} ${multi ? 'no incluye' : 'no es'} ${formatValue(leaf.value, field)}`;
    case 'in': {
      const [only, ...rest] = leaf.value;
      if (only !== undefined && rest.length === 0) {
        return `${subject} ${multi ? 'incluye' : 'es'} ${formatValue(only, field)}`;
      }
      const verb = multi ? 'incluye alguna de estas' : 'es una de estas';
      return `${subject} ${verb} ${formatList(leaf.value, field)}`;
    }
    default: {
      const words = COMPARISONS[leaf.op][field?.type === 'date' ? 'date' : 'plain'];
      return `${subject} ${words} ${formatValue(leaf.value, field)}`;
    }
  }
}

function describePart(
  condition: Condition,
  fields: readonly FieldDef[],
  nested: boolean,
): string {
  if ('fieldKey' in condition) return describeLeaf(condition, fields);
  const [children, joiner] =
    'all' in condition ? [condition.all, ' y '] : [condition.any, ' o '];
  const [only] = children;
  if (only && children.length === 1) return describePart(only, fields, nested);
  const text = children.map((child) => describePart(child, fields, true)).join(joiner);
  return nested ? `(${text})` : text;
}

export function describeCondition(condition: Condition, fields: readonly FieldDef[]): string {
  return `Si ${describePart(condition, fields, false)}`;
}
