/** Opciones de una pregunta y las condiciones de otras que las usan. */
import type { Condition, ConditionScalar, FieldDef } from '@/lib/form-schema';
import type { EditorState } from './editor-state';

type Leaf = Extract<Condition, { fieldKey: string }>;

function leaves(condition: Condition | undefined): Leaf[] {
  if (!condition) return [];
  if ('all' in condition) return condition.all.flatMap(leaves);
  if ('any' in condition) return condition.any.flatMap(leaves);
  return [condition];
}

const valuesOf = (leaf: Leaf): ConditionScalar[] => {
  if (leaf.op === 'answered') return [];
  return Array.isArray(leaf.value) ? leaf.value : [leaf.value];
};

const fieldLeaves = (field: FieldDef) => [
  ...leaves(field.visibleIf),
  ...leaves(field.requiredIf),
];

/** Preguntas con una condición que mira ese valor de esa pregunta. */
export const conditionUsers = (
  fields: readonly FieldDef[],
  target: string,
  value: string,
): string[] =>
  fields
    .filter((field) =>
      fieldLeaves(field).some(
        (leaf) => leaf.fieldKey === target && valuesOf(leaf).includes(value),
      ),
    )
    .map((field) => field.fieldKey);

/** Condiciones que piden una opción inexistente. */
export function staleOptionUses(fields: readonly FieldDef[]) {
  return fields.flatMap((field) => {
    const stale = fieldLeaves(field).flatMap((leaf) => {
      const target = fields.find((item) => item.fieldKey === leaf.fieldKey);
      if (!target || !('options' in target)) return [];
      const options = target.options.map((option) => option.trim());
      // Con opciones vacías o repetidas el aviso es el de esa pregunta.
      if (options.includes('') || new Set(options).size !== options.length) return [];
      const missing = valuesOf(leaf).some(
        (value) => typeof value === 'string' && !options.includes(value),
      );
      return missing ? [target] : [];
    });
    const target = stale[0];
    return target ? [{ fieldKey: field.fieldKey, target }] : [];
  });
}

function renameValue(condition: Condition, target: string, from: string, to: string): Condition {
  if ('all' in condition) {
    return { all: condition.all.map((child) => renameValue(child, target, from, to)) };
  }
  if ('any' in condition) {
    return { any: condition.any.map((child) => renameValue(child, target, from, to)) };
  }
  if (condition.fieldKey !== target) return condition;
  if (condition.op === 'eq' || condition.op === 'neq') {
    return condition.value === from ? { ...condition, value: to } : condition;
  }
  if (condition.op === 'in') {
    return { ...condition, value: condition.value.map((value) => (value === from ? to : value)) };
  }
  return condition;
}

const renameIn = (fields: readonly FieldDef[], target: string, from: string, to: string) =>
  fields.map((field) => ({
    ...field,
    ...(field.visibleIf && { visibleIf: renameValue(field.visibleIf, target, from, to) }),
    ...(field.requiredIf && { requiredIf: renameValue(field.requiredIf, target, from, to) }),
  }));

/**
 * Cambia las opciones. Las condiciones solo siguen a un valor no vacío y que no sea de otra
 * opción: así, mientras se escribe, nunca saltan a la opción equivocada.
 */
export function syncOptions(
  state: EditorState,
  fieldKey: string,
  options: string[],
  from: (number | null)[],
): EditorState {
  const field = state.fields.find((item) => item.fieldKey === fieldKey);
  if (!field || !('options' in field)) return state;
  const uid = state.uids.get(fieldKey) ?? fieldKey;
  const previous = state.anchors.get(uid) ?? field.options.map((option) => option.trim());
  const anchors = from.map((index) => (index === null ? '' : (previous[index] ?? '')));
  const clean = options.map((option) => option.trim());

  let fields: FieldDef[] = state.fields.map((item) =>
    item === field ? { ...field, options } : item,
  );
  clean.forEach((value, i) => {
    const anchor = anchors[i];
    if (!value || value === anchor) return;
    const taken = (list: readonly string[]) => list.some((item, j) => j !== i && item === value);
    if (taken(clean) || taken(anchors)) return;
    if (anchor) fields = renameIn(fields, fieldKey, anchor, value);
    anchors[i] = value;
  });

  return { ...state, fields, anchors: new Map(state.anchors).set(uid, anchors) };
}
