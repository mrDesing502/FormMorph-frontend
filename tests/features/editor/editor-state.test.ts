import { describe, expect, it } from 'vitest';
import {
  addAction,
  commitLabelAction,
  duplicateAction,
  editorReducer,
  initEditorState,
  type EditorAction,
  type EditorState,
} from '@/components/form-editor/editor-state';
import { draftSchema, type FieldDef } from '@/lib/form-schema';
import { allTypesDraft } from '../forms.fixtures';

const run = (state: EditorState, ...actions: EditorAction[]) => actions.reduce(editorReducer, state);
const empty = () => initEditorState(draftSchema.parse({ fields: [] }));
const keys = (state: EditorState) => state.fields.map((field) => field.fieldKey);
const at = (state: EditorState, index: number) => state.fields[index] as FieldDef;

function added(label: string) {
  let state = empty();
  state = run(state, addAction(state, 'short_text', null));
  const field = at(state, 0);
  return run(state, { type: 'update', fieldKey: field.fieldKey, field: { ...field, label } });
}

describe('estado del editor', () => {
  it('confirma la clave con el primer texto propio y ya no la cambia', () => {
    let state = added('Tu correo');
    const provisional = at(state, 0).fieldKey;
    const uid = state.uids.get(provisional);
    expect(provisional).toMatch(/^pregunta_/);

    state = run(state, commitLabelAction(state, provisional));
    const key = at(state, 0).fieldKey;
    expect(key).toMatch(/^tu_correo_/);
    expect(state.selected).toBe(key);
    expect(state.uids.get(key)).toBe(uid);

    state = run(state, { type: 'update', fieldKey: key, field: { ...at(state, 0), label: 'Otro' } });
    state = run(state, commitLabelAction(state, key));
    expect(at(state, 0).fieldKey).toBe(key);
  });

  it('no renombra sin texto propio ni las preguntas que venían del servidor', () => {
    let state = added('Nueva pregunta');
    const key = at(state, 0).fieldKey;
    state = run(state, commitLabelAction(state, key));
    expect(keys(state)).toEqual([key]);

    let loaded = initEditorState(allTypesDraft());
    loaded = run(loaded, {
      type: 'update',
      fieldKey: 'nombre',
      field: { ...at(loaded, 0), label: 'Nombre completo' },
    });
    expect(at(run(loaded, commitLabelAction(loaded, 'nombre')), 0).fieldKey).toBe('nombre');
  });

  it('publicar congela las claves', () => {
    let state = added('Edad');
    const key = at(state, 0).fieldKey;
    state = run(state, { type: 'markPublished' });
    expect(keys(run(state, commitLabelAction(state, key)))).toEqual([key]);
  });

  it('duplica con clave nueva y copia las condiciones', () => {
    let state = initEditorState(allTypesDraft());
    state = run(state, duplicateAction(state, 'atencion'));
    const copy = at(state, state.fields.length - 1);
    expect(copy.fieldKey).not.toBe('atencion');
    expect(copy.visibleIf).toEqual({ fieldKey: 'resuelto', op: 'eq', value: true });
    expect(state.selected).toBe(copy.fieldKey);
  });

  it('borra y restaura en su posición, con las condiciones al día tras un renombrado', () => {
    let state = added('Origen');
    const origin = at(state, 0).fieldKey;
    state = run(state, addAction(state, 'long_text', origin));
    const second = at(state, 1);
    state = run(state, {
      type: 'update',
      fieldKey: second.fieldKey,
      field: { ...second, visibleIf: { fieldKey: origin, op: 'answered' } },
    });
    state = run(state, { type: 'remove', fieldKey: second.fieldKey });
    const uid = state.removed[0]?.uid as string;
    state = run(state, commitLabelAction(state, origin));
    state = run(state, { type: 'restore', uid });
    expect(at(state, 1).visibleIf).toEqual({ fieldKey: at(state, 0).fieldKey, op: 'answered' });
    expect(state.removed).toEqual([]);
  });

  it('mueve, cambia de tipo, ajustes y respeta el máximo', () => {
    let state = initEditorState(allTypesDraft());
    state = run(state, { type: 'move', fieldKey: 'comentario', to: 0 });
    expect(keys(state).slice(0, 2)).toEqual(['comentario', 'nombre']);
    state = run(state, { type: 'changeType', fieldKey: 'canal', fieldType: 'multi_choice' });
    expect(state.fields.find((f) => f.fieldKey === 'canal')?.type).toBe('multi_choice');
    state = run(state, { type: 'setSettings', settings: { consentText: 'Sí' } });
    expect(state.settings.consentText).toBe('Sí');
    while (state.fields.length < 100) state = run(state, addAction(state, 'date', null));
    expect(run(state, addAction(state, 'date', null))).toBe(state);
  });
});
