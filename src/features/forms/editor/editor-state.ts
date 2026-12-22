/**
 * Estado del editor. El reductor es puro: las claves nuevas (que son aleatorias) llegan en la acción.
 */
import { newFieldKey, renameFieldKey } from '@/lib/field-key';
import { createField } from '@/lib/field-types';
import {
  MAX_FIELDS,
  MAX_LABEL,
  type Condition,
  type Draft,
  type FieldDef,
  type FieldType,
  type FormSettings,
} from '@/lib/form-schema';
import { fieldReducer, setTexts } from './field-reducer';
import type { Bound, BoundTexts } from './limits';

export type ConditionKind = 'visibleIf' | 'requiredIf';

export interface RemovedField {
  uid: string;
  field: FieldDef;
  index: number;
  provisionalLabel: string | undefined;
}

export interface EditorState {
  fields: FieldDef[];
  settings: FormSettings;
  selected: string | null;
  /** La selección la hizo la persona: lo nuevo va debajo. */
  chosen: boolean;
  /** `fieldKey` → identidad estable: el renombrado no debe remontar la tarjeta. */
  uids: ReadonlyMap<string, string>;
  /** Claves que aún pueden cambiar, con el texto con el que nació la pregunta. */
  provisional: ReadonlyMap<string, string>;
  removed: readonly RemovedField[];
  /** `uid` → mínimo y máximo tal como se escribieron, aunque aún no sean números. */
  texts: ReadonlyMap<string, BoundTexts>;
  /** `uid` → valor de cada opción que usan las condiciones (el último válido). */
  anchors: ReadonlyMap<string, readonly string[]>;
}

export type EditorAction =
  | { type: 'add'; field: FieldDef; after: string | null }
  | { type: 'duplicate'; fieldKey: string; newKey: string }
  | { type: 'remove'; fieldKey: string }
  | { type: 'restore'; uid: string }
  | { type: 'move'; fieldKey: string; to: number }
  /** Para deshacer: la clave pudo cambiar desde el movimiento. */
  | { type: 'moveBack'; uid: string; to: number }
  | { type: 'update'; fieldKey: string; field: FieldDef }
  | { type: 'changeType'; fieldKey: string; fieldType: FieldType }
  | { type: 'revertType'; uid: string; previous: FieldDef; texts: BoundTexts | undefined }
  | { type: 'limit'; fieldKey: string; bound: Bound; text: string }
  /** `from`: índice anterior de cada opción; `null` si es nueva. */
  | { type: 'options'; fieldKey: string; options: string[]; from: (number | null)[] }
  | { type: 'restoreOption'; uid: string; index: number; text: string; anchor: string }
  | { type: 'condition'; fieldKey: string; kind: ConditionKind; value: Condition | undefined }
  | { type: 'commitLabel'; fieldKey: string; newKey: string }
  | { type: 'setSettings'; settings: FormSettings }
  | { type: 'markPublished' }
  | { type: 'select'; fieldKey: string | null };

export function initEditorState({ fields, settings }: Draft): EditorState {
  return {
    fields: [...fields],
    settings,
    selected: fields[0]?.fieldKey ?? null,
    chosen: false,
    uids: new Map(fields.map((field) => [field.fieldKey, field.fieldKey])),
    provisional: new Map(),
    removed: [],
    texts: new Map(),
    anchors: new Map(),
  };
}

/** Incluye las borradas: se pueden recuperar con «Deshacer». */
export const usedKeys = (state: EditorState): string[] => [
  ...state.fields.map((field) => field.fieldKey),
  ...state.removed.map((item) => item.field.fieldKey),
];

export const addAction = (
  state: EditorState,
  fieldType: FieldType,
  after: string | null,
): EditorAction => ({ type: 'add', field: createField(fieldType, usedKeys(state)), after });

export function duplicateAction(state: EditorState, fieldKey: string): EditorAction {
  const label = state.fields.find((field) => field.fieldKey === fieldKey)?.label ?? '';
  const untouched = label === createField('short_text', []).label;
  return {
    type: 'duplicate',
    fieldKey,
    newKey: newFieldKey(usedKeys(state), untouched ? '' : label),
  };
}

export function commitLabelAction(state: EditorState, fieldKey: string): EditorAction {
  const label = state.fields.find((field) => field.fieldKey === fieldKey)?.label ?? '';
  return { type: 'commitLabel', fieldKey, newKey: newFieldKey(usedKeys(state), label) };
}


function insert(fields: readonly FieldDef[], index: number, field: FieldDef): FieldDef[] {
  return [...fields.slice(0, index), field, ...fields.slice(index)];
}

export const indexOf = (state: EditorState, fieldKey: string) =>
  state.fields.findIndex((field) => field.fieldKey === fieldKey);

export const uidOf = (state: EditorState, fieldKey: string) =>
  state.uids.get(fieldKey) ?? fieldKey;

export function replaceAt(state: EditorState, index: number, field: FieldDef): EditorState {
  return { ...state, fields: state.fields.map((item, i) => (i === index ? field : item)) };
}

function withEntry(map: ReadonlyMap<string, string>, key: string, value: string) {
  return new Map(map).set(key, value);
}

function without(map: ReadonlyMap<string, string>, key: string) {
  const next = new Map(map);
  next.delete(key);
  return next;
}

function renameKey(map: ReadonlyMap<string, string>, from: string, to: string) {
  return new Map([...map].map(([key, value]) => [key === from ? to : key, value]));
}

function commitLabel(state: EditorState, fieldKey: string, newKey: string): EditorState {
  const field = state.fields[indexOf(state, fieldKey)];
  const initial = state.provisional.get(fieldKey);
  if (!field || initial === undefined) return state;
  const label = field.label.trim();
  if (!label || label.length > MAX_LABEL || label === initial) return state;
  return {
    ...state,
    fields: renameFieldKey(state.fields, fieldKey, newKey),
    selected: state.selected === fieldKey ? newKey : state.selected,
    uids: renameKey(state.uids, fieldKey, newKey),
    // La clave se confirma una sola vez.
    provisional: without(state.provisional, fieldKey),
    removed: state.removed.map((item) => ({
      ...item,
      field: renameFieldKey([item.field], fieldKey, newKey)[0] ?? item.field,
    })),
  };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'add': {
      if (state.fields.length >= MAX_FIELDS) return state;
      const after = action.after === null ? -1 : indexOf(state, action.after);
      const index = after < 0 ? state.fields.length : after + 1;
      const { fieldKey, label } = action.field;
      return {
        ...state,
        fields: insert(state.fields, index, action.field),
        selected: fieldKey,
        chosen: true,
        uids: withEntry(state.uids, fieldKey, fieldKey),
        provisional: withEntry(state.provisional, fieldKey, label),
      };
    }
    case 'duplicate': {
      const index = indexOf(state, action.fieldKey);
      const source = state.fields[index];
      if (!source || state.fields.length >= MAX_FIELDS) return state;
      const copy: FieldDef = { ...structuredClone(source), fieldKey: action.newKey };
      return {
        ...state,
        fields: insert(state.fields, index + 1, copy),
        selected: action.newKey,
        chosen: true,
        uids: withEntry(state.uids, action.newKey, action.newKey),
        provisional: withEntry(state.provisional, action.newKey, copy.label),
        texts: setTexts(state, action.newKey, state.texts.get(uidOf(state, action.fieldKey))),
      };
    }
    case 'remove': {
      const index = indexOf(state, action.fieldKey);
      const field = state.fields[index];
      if (!field) return state;
      const fields = state.fields.filter((_, i) => i !== index);
      const neighbor = fields[Math.min(index, fields.length - 1)];
      const removed: RemovedField = {
        uid: state.uids.get(field.fieldKey) ?? field.fieldKey,
        field,
        index,
        provisionalLabel: state.provisional.get(field.fieldKey),
      };
      return {
        ...state,
        fields,
        selected:
          state.selected === field.fieldKey ? (neighbor?.fieldKey ?? null) : state.selected,
        chosen: state.chosen && state.selected !== field.fieldKey,
        uids: without(state.uids, field.fieldKey),
        provisional: without(state.provisional, field.fieldKey),
        removed: [...state.removed, removed],
      };
    }
    case 'restore': {
      const item = state.removed.find((entry) => entry.uid === action.uid);
      if (!item || state.fields.length >= MAX_FIELDS) return state;
      const { fieldKey } = item.field;
      return {
        ...state,
        fields: insert(state.fields, Math.min(item.index, state.fields.length), item.field),
        selected: fieldKey,
        uids: withEntry(state.uids, fieldKey, item.uid),
        provisional:
          item.provisionalLabel === undefined
            ? state.provisional
            : withEntry(state.provisional, fieldKey, item.provisionalLabel),
        removed: state.removed.filter((entry) => entry !== item),
      };
    }
    case 'move': {
      const from = indexOf(state, action.fieldKey);
      const field = state.fields[from];
      const to = Math.max(0, Math.min(action.to, state.fields.length - 1));
      if (!field || from === to) return state;
      const rest = state.fields.filter((_, i) => i !== from);
      return { ...state, fields: insert(rest, to, field) };
    }
    case 'moveBack': {
      const field = state.fields.find((item) => uidOf(state, item.fieldKey) === action.uid);
      return field
        ? editorReducer(state, { type: 'move', fieldKey: field.fieldKey, to: action.to })
        : state;
    }
    case 'update': {
      const index = indexOf(state, action.fieldKey);
      if (index < 0) return state;
      // La clave solo cambia con `commitLabel`.
      return replaceAt(state, index, { ...action.field, fieldKey: action.fieldKey });
    }
    case 'changeType':
    case 'revertType':
    case 'limit':
    case 'options':
    case 'restoreOption':
    case 'condition':
      return fieldReducer(state, action);
    case 'commitLabel':
      return commitLabel(state, action.fieldKey, action.newKey);
    case 'setSettings':
      return { ...state, settings: action.settings };
    case 'markPublished':
      return {
        ...state,
        provisional: new Map(),
        removed: state.removed.map((item) => ({ ...item, provisionalLabel: undefined })),
      };
    case 'select':
      return { ...state, selected: action.fieldKey, chosen: action.fieldKey !== null };
  }
}
