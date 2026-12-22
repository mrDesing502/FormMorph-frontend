/** Cambios sobre el árbol y qué valor sobrevive al cambiar de pregunta o comparación. */
import { operatorsFor, type Op } from '@/lib/conditions';
import type { ConditionScalar, FieldDef } from '@/lib/form-schema';
import {
  newItem,
  valueIssue,
  type DraftGroup,
  type DraftNode,
  type DraftRule,
  type DraftValue,
} from './condition-draft';

export function updateNode(
  group: DraftGroup,
  id: string,
  change: (node: DraftNode) => DraftNode,
): DraftGroup {
  if (group.id === id) return change(group) as DraftGroup;
  return {
    ...group,
    children: group.children.map((child) => {
      if (child.id === id) return change(child);
      return child.kind === 'group' ? updateNode(child, id, change) : child;
    }),
  };
}

export function removeNode(group: DraftGroup, id: string): DraftGroup {
  return {
    ...group,
    children: group.children
      .filter((child) => child.id !== id)
      .map((child) => (child.kind === 'group' ? removeNode(child, id) : child)),
  };
}

/** Adapta el valor a la pregunta y la comparación; lo que no encaja se descarta. */
function adaptValue(field: FieldDef, op: Op, value: DraftValue): DraftValue {
  if (op === 'answered') return undefined;
  const fits = (item: ConditionScalar | undefined) => valueIssue(field, item) === undefined;
  if (op === 'in') {
    const items = Array.isArray(value) ? value : [newItem(value)];
    const kept = items.filter((item) => fits(item.value));
    if (kept.length > 0) return kept;
    // Elección y sí/no usan casillas: empiezan sin ninguna. El resto, con un hueco.
    return 'options' in field || field.type === 'yes_no' ? [] : [newItem()];
  }
  const single = Array.isArray(value) ? (value.length === 1 ? value[0]?.value : undefined) : value;
  return fits(single) ? single : undefined;
}

export function withField(rule: DraftRule, field: FieldDef): DraftRule {
  const op = rule.op && operatorsFor(field).includes(rule.op) ? rule.op : 'eq';
  return {
    ...rule,
    fieldKey: field.fieldKey,
    op,
    value: adaptValue(field, op, rule.value),
  };
}

export function withOperator(rule: DraftRule, field: FieldDef, op: Op): DraftRule {
  return { ...rule, op, value: adaptValue(field, op, rule.value) };
}
