/** Conecta el panel de propiedades de la pregunta elegida con el estado del editor. */
import type { Dispatch } from 'react';
import type { FieldDef } from '@/lib/form-schema';
import { uidOf, type EditorAction, type EditorState } from './editor-state';
import type { EditorProblem } from './problems';
import { PropertiesPanel } from './properties/properties-panel';
import type { useConditionMemory } from './use-condition-memory';
import type { useQuestionActions } from './use-question-actions';

export function SelectedPanel({
  anonymous,
  settingsHref,
  state,
  field,
  problems,
  readOnly,
  memory,
  dispatch,
  questions,
  onCommitLabel,
}: {
  anonymous: boolean;
  settingsHref: string | undefined;
  state: EditorState;
  field: FieldDef;
  problems: readonly EditorProblem[];
  readOnly: boolean;
  memory: ReturnType<typeof useConditionMemory>;
  dispatch: Dispatch<EditorAction>;
  questions: ReturnType<typeof useQuestionActions>;
  onCommitLabel: () => void;
}) {
  const { fieldKey } = field;
  const uid = uidOf(state, fieldKey);

  return (
    <PropertiesPanel
      uid={uid}
      undo={questions.panelUndo?.uid === uid ? questions.panelUndo : null}
      settingsHref={settingsHref}
      anonymous={anonymous}
      field={field}
      fields={state.fields}
      problems={problems.filter((problem) => problem.fieldKey === fieldKey)}
      readOnly={readOnly}
      provisional={state.provisional.has(fieldKey)}
      texts={state.texts.get(uid)}
      memory={memory.of(uid)}
      onMemory={(kind, value) => memory.set(uid, kind, value)}
      onChange={(next) => dispatch({ type: 'update', fieldKey, field: next })}
      onCommitLabel={onCommitLabel}
      onChangeType={(type) => questions.changeType(fieldKey, type)}
      onLimit={(bound, text) => dispatch({ type: 'limit', fieldKey, bound, text })}
      onOptions={(options, from) => dispatch({ type: 'options', fieldKey, options, from })}
      onRemoveOption={(index) => questions.removeOption(fieldKey, index)}
      onCondition={(kind, value) => dispatch({ type: 'condition', fieldKey, kind, value })}
    />
  );
}
