import { useCallback, useMemo, useState } from 'react';
import { renameInMemory, type ConditionMemory } from '@/components/conditions';
import type { ConditionKind, EditorState } from './editor-state';
import type { UnfinishedCondition } from './problems';

const KINDS = ['visibleIf', 'requiredIf'] as const;

/** Condiciones a medias, por pregunta: siguen contando aunque su panel no esté a la vista. */
export function useConditionMemory({ fields, uids }: EditorState) {
  const [map, setMap] = useState<ReadonlyMap<string, ConditionMemory>>(new Map());

  const set = useCallback((uid: string, kind: ConditionKind, value?: ConditionMemory) => {
    const key = `${uid}:${kind}`;
    setMap((current) => {
      if (current.get(key) === value) return current;
      const next = new Map(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });
  }, []);

  const renameKey = useCallback((from: string, to: string) => {
    setMap(
      (current) =>
        new Map([...current].map(([key, value]) => [key, renameInMemory(value, from, to)])),
    );
  }, []);

  const of = (uid: string) => ({
    visibleIf: map.get(`${uid}:visibleIf`),
    requiredIf: map.get(`${uid}:requiredIf`),
  });

  const unfinished = useMemo<UnfinishedCondition[]>(
    () =>
      fields.flatMap(({ fieldKey }) =>
        KINDS.filter((kind) => map.has(`${uids.get(fieldKey) ?? fieldKey}:${kind}`)).map(
          (kind) => ({ fieldKey, kind }),
        ),
      ),
    [fields, uids, map],
  );

  return { set, of, renameKey, unfinished };
}
