import { useEffect, useLayoutEffect, useRef, useState, type Dispatch, type RefObject } from 'react';
import { toast } from 'sonner';
import { validateFields, type FieldDef, type FieldType } from '@/lib/form-schema';
import {
  addAction,
  duplicateAction,
  editorReducer,
  type EditorAction,
  type EditorState,
} from './editor-state';
import { conditionUsers, staleOptionUses } from './option-changes';

const UNDO_MS = 10_000;

const names = (fields: readonly FieldDef[], keys: readonly string[]) =>
  fields
    .filter((field) => keys.includes(field.fieldKey))
    .map((field) => `«${field.label.trim() || 'Sin texto'}»`)
    .join(', ');

/** Preguntas cuya condición deja de apuntar a una anterior por este cambio. */
function newlyBroken(before: readonly FieldDef[], after: readonly FieldDef[]): string[] {
  const id = (p: { fieldKey: string; target?: string }) => `${p.fieldKey}:${p.target}`;
  const known = new Set(validateFields(before).map(id));
  return validateFields(after)
    .filter((p) => p.code === 'INVALID_CONDITION' && p.reason === 'not_previous')
    .filter((p) => !known.has(id(p)))
    .map((p) => p.fieldKey);
}

/** Preguntas cuya condición deja de encajar con el tipo o las opciones de otra. */
function newlyIncompatible(before: readonly FieldDef[], after: readonly FieldDef[]): string[] {
  const keys = (fields: readonly FieldDef[]) => [
    ...validateFields(fields)
      .filter((p) => p.code === 'INVALID_CONDITION' && p.reason === 'incompatible')
      .map((p) => p.fieldKey),
    ...staleOptionUses(fields).map((use) => use.fieldKey),
  ];
  const known = new Set(keys(before));
  return keys(after).filter((key) => !known.has(key));
}

const losesData = (before: FieldDef, after: FieldDef) =>
  ('options' in before && !('options' in after)) ||
  (['min', 'max'] as const).some((bound) => {
    const value = before.type === 'number' || before.type === 'scale' ? before[bound] : undefined;
    const kept = after.type === 'number' || after.type === 'scale' ? after[bound] : undefined;
    return Number.isFinite(value) && value !== kept;
  });

export interface PanelUndo {
  uid: string;
  kind: 'type' | 'option';
  title: string;
  description: string;
  undo: () => void;
}

type FocusTarget = { uid: string | null; action: string };

/** Acciones sobre las tarjetas, con sus avisos y a dónde va el foco después. */
export function useQuestionActions(
  state: EditorState,
  dispatch: Dispatch<EditorAction>,
  canvas: RefObject<HTMLElement | null>,
) {
  const focus = useRef<FocusTarget | null>(null);
  const toasts = useRef(new Set<string | number>());
  const [panelUndo, setPanelUndo] = useState<PanelUndo | null>(null);

  // `useLayoutEffect`: un efecto pasivo pendiente de otro render gastaría la petición antes de tiempo.
  useLayoutEffect(() => {
    const target = focus.current;
    const root = canvas.current;
    if (!target || !root) return;
    focus.current = null;
    const card = root.querySelector(`[data-uid="${target.uid}"]`);
    const element =
      card?.querySelector<HTMLElement>(`[data-action="${target.action}"]:not(:disabled)`) ??
      card?.querySelector<HTMLElement>('[data-action="select"]') ??
      root.querySelector<HTMLElement>('[data-canvas-title]');
    element?.focus();
    element?.scrollIntoView?.({ block: 'nearest' });
  });

  // Un «Deshacer» de una pantalla que ya no está no haría nada.
  useEffect(() => {
    const ids = toasts.current;
    return () => ids.forEach((id) => toast.dismiss(id));
  }, []);

  const uidOf = (fieldKey: string) => state.uids.get(fieldKey) ?? fieldKey;

  function notify(kind: 'message' | 'warning', title: string, description: string, undo: () => void) {
    const id = toast[kind](title, {
      description: description || undefined,
      duration: UNDO_MS,
      action: { label: 'Deshacer', onClick: undo },
    });
    toasts.current.add(id);
  }

  function created(action: EditorAction) {
    if (action.type === 'add') focus.current = { uid: action.field.fieldKey, action: 'select' };
    if (action.type === 'duplicate') focus.current = { uid: action.newKey, action: 'select' };
    dispatch(action);
  }

  return {
    /** «Deshacer» de lo hecho en el panel: un aviso flotante no se alcanza con el panel móvil. */
    panelUndo: panelUndo && {
      ...panelUndo,
      undo: () => {
        panelUndo.undo();
        setPanelUndo(null);
      },
    },
    changeType(fieldKey: string, fieldType: FieldType) {
      const previous = state.fields.find((field) => field.fieldKey === fieldKey);
      const action: EditorAction = { type: 'changeType', fieldKey, fieldType };
      const next = editorReducer(state, action);
      const changed = next.fields.find((field) => field.fieldKey === fieldKey);
      if (!previous || !changed || next === state) return;
      dispatch(action);
      const broken = newlyIncompatible(state.fields, next.fields);
      const lost = losesData(previous, changed);
      const uid = uidOf(fieldKey);
      const texts = state.texts.get(uid);
      if (!lost && !broken.length) return setPanelUndo(null);
      setPanelUndo({
        uid,
        kind: 'type',
        title: lost
          ? 'Al cambiar el tipo se quitaron opciones o límites.'
          : 'El cambio rompe condiciones.',
        description: broken.length
          ? `Revisa las condiciones de ${names(next.fields, broken)}.`
          : '',
        undo: () => dispatch({ type: 'revertType', uid, previous, texts }),
      });
    },
    removeOption(fieldKey: string, index: number) {
      const field = state.fields.find((item) => item.fieldKey === fieldKey);
      if (!field || !('options' in field) || field.options.length <= 1) return;
      const uid = uidOf(fieldKey);
      const text = field.options[index] ?? '';
      const anchor = state.anchors.get(uid)?.[index] ?? text.trim();
      const action: EditorAction = {
        type: 'options',
        fieldKey,
        options: field.options.filter((_, i) => i !== index),
        from: field.options.map((_, i) => i).filter((i) => i !== index),
      };
      const next = editorReducer(state, action);
      dispatch(action);
      const stillThere = field.options.some((item, i) => i !== index && item.trim() === anchor);
      const users = anchor && !stillThere ? conditionUsers(next.fields, fieldKey, anchor) : [];
      setPanelUndo({
        uid,
        kind: 'option',
        title: `Borraste la opción «${anchor || 'vacía'}».`,
        description: users.length
          ? `La usan las condiciones de ${names(next.fields, users)}. Corrígelas para guardar.`
          : '',
        undo: () => dispatch({ type: 'restoreOption', uid, index, text, anchor }),
      });
    },
    add: (type: FieldType) =>
      created(addAction(state, type, state.chosen ? state.selected : null)),
    duplicate: (fieldKey: string) => created(duplicateAction(state, fieldKey)),
    remove(fieldKey: string) {
      const action: EditorAction = { type: 'remove', fieldKey };
      const next = editorReducer(state, action);
      const removed = next.removed.at(-1);
      if (!removed) return;
      const broken = newlyBroken(state.fields, next.fields);
      const neighbor = next.fields[Math.min(removed.index, next.fields.length - 1)];
      focus.current = { uid: neighbor ? uidOf(neighbor.fieldKey) : null, action: 'select' };
      dispatch(action);
      notify(
        broken.length ? 'warning' : 'message',
        `Borraste ${names([removed.field], [fieldKey])}.`,
        broken.length
          ? `La usan las condiciones de ${names(next.fields, broken)}. Deshaz o corrígelas para guardar.`
          : '',
        () => {
          focus.current = { uid: removed.uid, action: 'select' };
          dispatch({ type: 'restore', uid: removed.uid });
        },
      );
    },
    move(fieldKey: string, to: number) {
      const from = state.fields.findIndex((field) => field.fieldKey === fieldKey);
      const action: EditorAction = { type: 'move', fieldKey, to };
      const next = editorReducer(state, action);
      if (next === state) return;
      // Al cambiar de sitio en el DOM el botón pierde el foco.
      const pressed = document.activeElement?.getAttribute('data-action');
      focus.current = { uid: uidOf(fieldKey), action: pressed ?? 'select' };
      dispatch(action);
      const broken = newlyBroken(state.fields, next.fields);
      if (!broken.length) return;
      notify(
        'warning',
        'Ese orden rompe una condición.',
        `Revisa ${names(next.fields, broken)}: las condiciones solo pueden usar preguntas anteriores.`,
        () => dispatch({ type: 'moveBack', uid: uidOf(fieldKey), to: from }),
      );
    },
  };
}
