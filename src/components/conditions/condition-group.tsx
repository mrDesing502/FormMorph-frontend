import { ListPlus, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MAX_CONDITION_CHILDREN, MAX_CONDITION_DEPTH } from '@/lib/form-schema';
import { addRuleId, useBuilder } from './builder-context';
import type { DraftGroup } from './condition-draft';
import { ConditionRule } from './condition-rule';

const MODES = [
  ['all', 'Todas'],
  ['any', 'Alguna'],
] as const;

function Mode({ group }: { group: DraftGroup }) {
  const { uid, setMode } = useBuilder();
  const name = `${uid}-${group.id}-modo`;

  return (
    <div role="radiogroup" aria-label="Se cumplen" className="flex flex-wrap items-center gap-1">
      <span aria-hidden="true" className="mr-1 text-sm">
        Se cumplen
      </span>
      {/* Las dos opciones bajan juntas. */}
      <div className="flex gap-1">
        {MODES.map(([mode, label]) => (
        <label
          key={mode}
          className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-2 text-sm font-semibold hover:bg-muted has-disabled:cursor-not-allowed has-disabled:opacity-60"
        >
          <input
            type="radio"
            name={name}
            checked={group.mode === mode}
            onChange={() => setMode(group.id, mode)}
            className="size-5 accent-primary"
          />
          {label}
        </label>
        ))}
      </div>
    </div>
  );
}

/** `level` empieza en 1; `position` numera reglas y grupos («2.1»). */
export function GroupBody({
  group,
  level,
  position,
}: {
  group: DraftGroup;
  level: number;
  position: string;
}) {
  const { fields, uid, add, remove } = useBuilder();
  const full = group.children.length >= MAX_CONDITION_CHILDREN;
  const deepest = level >= MAX_CONDITION_DEPTH;
  const noteId = `${uid}-${group.id}-limite`;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {(level > 1 || group.children.length > 0) && <Mode group={group} />}
      {group.children.map((child, index) => {
        const number = `${position}${index + 1}`;
        return child.kind === 'rule' ? (
          <ConditionRule key={child.id} rule={child} parent={group} position={number} />
        ) : (
          <fieldset key={child.id} className="min-w-0 border-l-2 border-control-border pl-2">
            <legend className="sr-only">Grupo {number}</legend>
            <div className="flex items-center justify-between gap-2">
              <span aria-hidden="true" className="text-sm font-semibold">
                Grupo {number}
              </span>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Quitar grupo ${number}`}
                onClick={() => remove(group, child.id)}
              >
                <Trash2 aria-hidden="true" className="size-5" />
              </Button>
            </div>
            <GroupBody group={child} level={level + 1} position={`${number}.`} />
          </fieldset>
        );
      })}
      {level > 1 && group.children.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Este grupo no tiene reglas. Añade una o quita el grupo.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          id={addRuleId(uid, group.id)}
          size="sm"
          variant="secondary"
          disabled={full || fields.length === 0}
          aria-describedby={full ? noteId : undefined}
          onClick={() => add(group.id, 'rule')}
        >
          <Plus aria-hidden="true" className="size-4" />
          Añadir regla
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={full || deepest || fields.length === 0}
          aria-describedby={full || deepest ? noteId : undefined}
          onClick={() => add(group.id, 'group')}
        >
          <ListPlus aria-hidden="true" className="size-4" />
          Añadir grupo
        </Button>
      </div>
      {(full || deepest) && (
        <p id={noteId} className="text-sm text-muted-foreground">
          {full
            ? `Este grupo llegó al máximo de ${MAX_CONDITION_CHILDREN} reglas y grupos.`
            : `No se puede anidar más: el máximo es de ${MAX_CONDITION_DEPTH} niveles.`}
        </p>
      )}
    </div>
  );
}
