import { createContext, use } from 'react';
import type { FieldDef } from '@/lib/form-schema';
import type { DraftGroup, DraftRule } from './condition-draft';

export interface BuilderState {
  fields: readonly FieldDef[];
  byKey: ReadonlyMap<string, FieldDef>;
  /** Prefijo de los id del DOM, para mover el foco. */
  uid: string;
  updateRule: (id: string, change: (rule: DraftRule) => DraftRule) => void;
  setMode: (id: string, mode: DraftGroup['mode']) => void;
  add: (parentId: string, kind: 'rule' | 'group') => void;
  remove: (parent: DraftGroup, id: string) => void;
}

export const BuilderContext = createContext<BuilderState | null>(null);

export function useBuilder() {
  const state = use(BuilderContext);
  if (!state) throw new Error('Falta <ConditionBuilder>.');
  return state;
}

export const questionId = (uid: string, nodeId: string) => `${uid}-${nodeId}-pregunta`;
export const addRuleId = (uid: string, nodeId: string) => `${uid}-${nodeId}-anadir`;
