import { useCallback, useMemo, useReducer } from 'react';
import type { Draft, FormSettings } from '@/lib/form-schema';
import { editorReducer, initEditorState } from './editor-state';
import { checkDraft } from './problems';
import { useConditionMemory } from './use-condition-memory';

/** Estado del lienzo de preguntas. Se pinta con `QuestionWorkbench`. */
export function useFormEditor(
  /** Solo cuenta al montar: lo que llegue después no pisa lo escrito. */
  initial: Draft,
  /** Si los ajustes se editan en otra parte, los vigentes. */
  settings?: FormSettings,
) {
  const [state, dispatch] = useReducer(editorReducer, initial, initEditorState);
  const { fields } = state;
  const current = settings ?? state.settings;
  const draft = useMemo(() => ({ fields, settings: current }), [fields, current]);
  const memory = useConditionMemory(state);
  const { body, problems } = useMemo(
    () => checkDraft(draft, memory.unfinished),
    [draft, memory.unfinished],
  );
  /** Las claves dejan de poder cambiar. */
  const markPublished = useCallback(() => dispatch({ type: 'markPublished' }), []);

  return {
    state,
    dispatch,
    memory,
    /** Lo que se ve, aunque esté a medias. */
    draft,
    /** Lo que se puede enviar; `null` si hay algo por corregir. */
    body,
    problems,
    markPublished,
  };
}

export type FormEditor = ReturnType<typeof useFormEditor>;
