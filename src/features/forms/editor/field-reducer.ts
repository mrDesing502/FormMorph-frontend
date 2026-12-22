/** Cambios dentro de una pregunta: tipo, límites, opciones y condiciones. */
import { changeFieldType } from '@/lib/field-types';
import type { FieldDef } from '@/lib/form-schema';
import { indexOf, replaceAt, uidOf, type EditorAction, type EditorState } from './editor-state';
import { parseBound, type BoundTexts } from './limits';
import { syncOptions } from './option-changes';

function withoutNaN(field: FieldDef): FieldDef {
  if (field.type !== 'number') return field;
  const next = { ...field };
  if (Number.isNaN(next.min)) delete next.min;
  if (Number.isNaN(next.max)) delete next.max;
  return next;
}

export function setTexts(state: EditorState, uid: string, texts: BoundTexts | undefined) {
  const next = new Map(state.texts);
  if (texts) next.set(uid, texts);
  else next.delete(uid);
  return next;
}

/** Pone la propiedad o la quita del todo si no hay valor. */
function withOptional(field: FieldDef, key: string, value: unknown): FieldDef {
  const rest = Object.entries(field).filter(([name]) => name !== key);
  return Object.fromEntries(value === undefined ? rest : [...rest, [key, value]]) as FieldDef;
}

type FieldAction = Extract<
  EditorAction,
  { type: 'changeType' | 'revertType' | 'limit' | 'options' | 'restoreOption' | 'condition' }
>;

export function fieldReducer(state: EditorState, action: FieldAction): EditorState {
  switch (action.type) {
    case 'changeType': {
      const index = indexOf(state, action.fieldKey);
      const field = state.fields[index];
      if (!field || field.type === action.fieldType) return state;
      const next = withoutNaN(changeFieldType(field, action.fieldType));
      return {
        ...replaceAt(state, index, next),
        texts: setTexts(state, uidOf(state, field.fieldKey), undefined),
      };
    }
    case 'revertType': {
      const index = state.fields.findIndex((f) => uidOf(state, f.fieldKey) === action.uid);
      const current = state.fields[index];
      if (!current) return state;
      // Solo vuelve lo propio del tipo: lo demás pudo cambiar mientras tanto.
      const { fieldKey, label, required, sensitive, visibleIf, requiredIf } = current;
      const field: FieldDef = { ...action.previous, fieldKey, label, required, sensitive };
      delete field.visibleIf;
      delete field.requiredIf;
      if (visibleIf) field.visibleIf = visibleIf;
      if (requiredIf) field.requiredIf = requiredIf;
      return {
        ...replaceAt(state, index, field),
        texts: setTexts(state, action.uid, action.texts),
      };
    }
    case 'limit': {
      const index = indexOf(state, action.fieldKey);
      const field = state.fields[index];
      if (field?.type !== 'number' && field?.type !== 'scale') return state;
      const uid = uidOf(state, field.fieldKey);
      const value = parseBound(action.text);
      let next: FieldDef;
      if (field.type === 'scale') next = { ...field, [action.bound]: value ?? Number.NaN };
      else next = withOptional(field, action.bound, value);
      return {
        ...replaceAt(state, index, next),
        texts: setTexts(state, uid, { ...state.texts.get(uid), [action.bound]: action.text }),
      };
    }
    case 'options':
      return syncOptions(state, action.fieldKey, action.options, action.from);
    case 'restoreOption': {
      const field = state.fields.find((f) => uidOf(state, f.fieldKey) === action.uid);
      if (!field || !('options' in field)) return state;
      const at = Math.min(action.index, field.options.length);
      const anchors = [...(state.anchors.get(action.uid) ?? field.options.map((o) => o.trim()))];
      anchors.splice(at, 0, action.anchor);
      const options = [...field.options];
      options.splice(at, 0, action.text);
      const index = state.fields.indexOf(field);
      return {
        ...replaceAt(state, index, { ...field, options }),
        anchors: new Map(state.anchors).set(action.uid, anchors),
      };
    }
    case 'condition': {
      const index = indexOf(state, action.fieldKey);
      const field = state.fields[index];
      if (!field) return state;
      return replaceAt(state, index, withOptional(field, action.kind, action.value));
    }
  }
}
