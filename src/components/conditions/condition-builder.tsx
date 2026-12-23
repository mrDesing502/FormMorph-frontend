import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import type { Condition, FieldDef } from '@/lib/form-schema';
import { addRuleId, BuilderContext, questionId, type BuilderState } from './builder-context';
import {
  conditionKey,
  fromCondition,
  hasBrokenRule,
  newGroup,
  newRule,
  toCondition,
  type Draft,
  type DraftNode,
} from './condition-draft';
import { removeNode, updateNode } from './condition-edits';
import { GroupBody } from './condition-group';

export interface ConditionBuilderProps {
  /** Solo las preguntas elegibles (p. ej. las anteriores). */
  fields: readonly FieldDef[];
  value: Condition | undefined;
  /** Solo se llama con condiciones completas y válidas; `undefined` = sin condición. */
  onChange: (value: Condition | undefined) => void;
  /** `true` mientras lo que se ve no se puede emitir (reglas a medias o rotas). */
  onIncompleteChange?: (incomplete: boolean) => void;
  disabled?: boolean;
  legend: string;
  /** Lo escrito a medias, guardado fuera: sobrevive a desmontar el constructor. */
  memory?: ConditionMemory | undefined;
  /** Avisa qué guardar; `undefined` cuando ya no hay nada a medias. Al desmontar no llama. */
  onMemoryChange?: (memory: ConditionMemory | undefined) => void;
}

export interface ConditionMemory {
  draft: Draft;
  propKey: string;
  emittedKey: string;
  dirty: boolean;
}

const synced = (value: Condition | undefined): ConditionMemory => ({
  draft: fromCondition(value),
  propKey: conditionKey(value),
  emittedKey: conditionKey(value),
  dirty: false,
});

/** Al reutilizarlo para otra pregunta, ponle `key` para no arrastrar reglas a medias. */
export function ConditionBuilder({
  fields,
  value,
  onChange,
  onIncompleteChange,
  disabled = false,
  legend,
  memory,
  onMemoryChange,
}: ConditionBuilderProps) {
  const uid = useId();
  const byKey = useMemo(() => new Map(fields.map((field) => [field.fieldKey, field])), [fields]);
  const [local, setLocal] = useState(() => synced(value));
  const stored = memory ?? local;

  // Cambios desde fuera (deshacer, otra pregunta). El eco de lo emitido no toca el borrador.
  const propKey = conditionKey(value);
  let state = stored;
  if (propKey !== stored.propKey) {
    state = propKey === stored.emittedKey ? { ...stored, propKey } : synced(value);
  }
  if (!memory && state !== local) setLocal(state);
  // Lo guardado fuera que ya no corresponde se actualiza después de pintar.
  useEffect(() => {
    if (!memory || state === memory) return;
    onMemoryChange?.(state.dirty ? state : undefined);
  });

  const { draft } = state;
  const result = toCondition(draft, byKey);
  const incomplete = !result.complete || hasBrokenRule(draft.root, byKey);

  function edit(next: Draft) {
    const outcome = toCondition(next, byKey);
    const key = outcome.complete ? conditionKey(outcome.condition) : state.emittedKey;
    const edited = { ...state, draft: next, emittedKey: key, dirty: true };
    setLocal(edited);
    onMemoryChange?.(!outcome.complete || hasBrokenRule(next.root, byKey) ? edited : undefined);
    if (outcome.complete && key !== state.emittedKey) onChange(outcome.condition);
  }

  // Si las preguntas cambian y lo editado pasa a ser válido, también hay que emitirlo.
  const unsent =
    state.dirty && result.complete && conditionKey(result.condition) !== state.emittedKey;
  useEffect(() => {
    if (!unsent || !result.complete) return;
    onMemoryChange?.(undefined);
    onChange(result.condition);
  });

  const report = useRef(onIncompleteChange);
  useEffect(() => {
    report.current = onIncompleteChange;
  });
  useEffect(() => {
    if (!incomplete) return;
    report.current?.(true);
    return () => report.current?.(false);
  }, [incomplete]);

  const focusId = useRef<string | undefined>(undefined);
  // `useLayoutEffect`: un efecto pasivo pendiente de otro render gastaría la petición antes de tiempo.
  useLayoutEffect(() => {
    if (!focusId.current) return;
    document.getElementById(focusId.current)?.focus();
    focusId.current = undefined;
  });

  const target = (node: DraftNode) =>
    node.kind === 'rule' ? questionId(uid, node.id) : addRuleId(uid, node.id);

  const actions: BuilderState = {
    fields,
    byKey,
    uid,
    updateRule: (id, change) =>
      edit({
        ...draft,
        root: updateNode(draft.root, id, (node) => (node.kind === 'rule' ? change(node) : node)),
      }),
    setMode: (id, mode) =>
      edit({
        ...draft,
        root: updateNode(draft.root, id, (node) =>
          node.kind === 'group' ? { ...node, mode } : node,
        ),
      }),
    add: (parentId, kind) => {
      const rule = newRule();
      const child = kind === 'rule' ? rule : newGroup([rule]);
      focusId.current = questionId(uid, rule.id);
      edit({
        ...draft,
        root: updateNode(draft.root, parentId, (node) =>
          node.kind === 'group' ? { ...node, children: [...node.children, child] } : node,
        ),
      });
    },
    remove: (parent, id) => {
      const index = parent.children.findIndex((child) => child.id === id);
      const neighbor = parent.children[index + 1] ?? parent.children[index - 1];
      focusId.current = neighbor ? target(neighbor) : addRuleId(uid, parent.id);
      edit({ ...draft, root: removeNode(draft.root, id) });
    },
  };

  const empty = draft.root.children.length === 0;

  return (
    <BuilderContext value={actions}>
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-2">
        <legend className="mb-1 text-sm font-semibold">{legend}</legend>
        {disabled && empty && <p className="text-sm text-muted-foreground">Sin condición.</p>}
        {fields.length === 0 && !disabled && (
          <p className="text-sm text-muted-foreground">
            No hay preguntas que puedas usar. Una condición depende de la respuesta a una pregunta
            anterior: añade una antes de esta.
          </p>
        )}
        {(disabled ? !empty : fields.length > 0 || !empty) && (
          <>
            {!empty && !disabled && (
              <p className="text-sm text-muted-foreground">
                Si una pregunta queda sin respuesta, su regla no se cumple, tampoco con «no es».
              </p>
            )}
            <GroupBody group={draft.root} level={1} position="" />
          </>
        )}
        {incomplete && (
          <Alert tone="warning">
            {hasBrokenRule(draft.root, byKey)
              ? 'Hay reglas que ya no funcionan. Corrígelas o quítalas.'
              : 'Falta completar la condición.'}{' '}
            {state.propKey === conditionKey(undefined)
              ? 'Todavía no se aplica.'
              : 'Mientras tanto se conserva la condición anterior.'}
          </Alert>
        )}
      </fieldset>
    </BuilderContext>
  );
}
