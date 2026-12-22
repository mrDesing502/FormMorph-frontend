/** Diferencias entre dos versiones publicadas, emparejando preguntas por `fieldKey`. */
import type { Condition, FieldDef, FieldType, FormSettings } from './form-schema';

export interface VersionContent {
  fields: readonly FieldDef[];
  settings: FormSettings;
}

export type FieldChange =
  | { kind: 'label'; before: string; after: string }
  | { kind: 'type'; before: FieldType; after: FieldType }
  | { kind: 'required' | 'sensitive'; after: boolean }
  | { kind: 'options'; added: string[]; removed: string[]; reordered: boolean }
  | { kind: 'min' | 'max'; before: number | undefined; after: number | undefined }
  | { kind: 'visibleIf' | 'requiredIf'; before: Condition | undefined; after: Condition | undefined };

/** `position`, `from` y `to` cuentan desde 1. */
export interface PlacedField {
  field: FieldDef;
  position: number;
}

export interface VersionDiff {
  added: PlacedField[];
  removed: PlacedField[];
  changed: { before: FieldDef; after: FieldDef; changes: FieldChange[] }[];
  moved: { field: FieldDef; from: number; to: number }[];
  consent: { before: string | undefined; after: string | undefined } | null;
}

/** JSON con las claves ordenadas: dos condiciones iguales dan el mismo texto. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item !== null && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  );
}

const optionsOf = (field: FieldDef): string[] => ('options' in field ? field.options : []);
const boundOf = (field: FieldDef, bound: 'min' | 'max') =>
  field.type === 'number' || field.type === 'scale' ? field[bound] : undefined;

function fieldChanges(before: FieldDef, after: FieldDef): FieldChange[] {
  const changes: FieldChange[] = [];
  if (before.label !== after.label) {
    changes.push({ kind: 'label', before: before.label, after: after.label });
  }
  if (before.type !== after.type) {
    changes.push({ kind: 'type', before: before.type, after: after.type });
  }
  for (const kind of ['required', 'sensitive'] as const) {
    if (before[kind] !== after[kind]) changes.push({ kind, after: after[kind] });
  }

  const previous = optionsOf(before);
  const next = optionsOf(after);
  const added = next.filter((option) => !previous.includes(option));
  const removed = previous.filter((option) => !next.includes(option));
  // Solo entre las que siguen: añadir o quitar una no es reordenar.
  const kept = previous.filter((option) => next.includes(option));
  const reordered = next
    .filter((option) => previous.includes(option))
    .some((option, index) => option !== kept[index]);
  if (added.length || removed.length || reordered) {
    changes.push({ kind: 'options', added, removed, reordered });
  }

  for (const kind of ['min', 'max'] as const) {
    const [from, to] = [boundOf(before, kind), boundOf(after, kind)];
    if (from !== to) changes.push({ kind, before: from, after: to });
  }
  for (const kind of ['visibleIf', 'requiredIf'] as const) {
    if (canonical(before[kind]) !== canonical(after[kind])) {
      changes.push({ kind, before: before[kind], after: after[kind] });
    }
  }
  return changes;
}

/** Subsecuencia común más larga: lo que queda fuera es lo que de verdad cambió de lugar. */
function longestCommonSubsequence(a: readonly string[], b: readonly string[]): Set<string> {
  const width = b.length + 1;
  const table = new Array<number>((a.length + 1) * width).fill(0);
  const at = (i: number, j: number) => table[i * width + j] ?? 0;
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i * width + j] =
        a[i] === b[j] ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const common = new Set<string>();
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    const key = a[i];
    if (key !== undefined && key === b[j]) {
      common.add(key);
      i++;
      j++;
    } else if (at(i + 1, j) >= at(i, j + 1)) i++;
    else j++;
  }
  return common;
}

const byKey = (fields: readonly FieldDef[]) =>
  new Map(fields.map((field, index) => [field.fieldKey, { field, position: index + 1 }]));

export function diffVersions(before: VersionContent, after: VersionContent): VersionDiff {
  const previous = byKey(before.fields);
  const next = byKey(after.fields);
  const stays = longestCommonSubsequence(
    [...previous.keys()].filter((key) => next.has(key)),
    [...next.keys()].filter((key) => previous.has(key)),
  );

  const diff: VersionDiff = {
    added: [...next.values()].filter(({ field }) => !previous.has(field.fieldKey)),
    removed: [...previous.values()].filter(({ field }) => !next.has(field.fieldKey)),
    changed: [],
    moved: [],
    consent: null,
  };
  for (const [key, { field, position }] of next) {
    const old = previous.get(key);
    if (!old) continue;
    const changes = fieldChanges(old.field, field);
    if (changes.length) diff.changed.push({ before: old.field, after: field, changes });
    if (!stays.has(key)) diff.moved.push({ field, from: old.position, to: position });
  }
  const [from, to] = [before.settings.consentText, after.settings.consentText];
  if (from !== to) diff.consent = { before: from, after: to };
  return diff;
}

export function isSameContent(diff: VersionDiff): boolean {
  const { added, removed, changed, moved, consent } = diff;
  return !consent && [added, removed, changed, moved].every((list) => list.length === 0);
}
