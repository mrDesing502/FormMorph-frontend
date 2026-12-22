/** Lo escrito a medias, cuando una pregunta cambia de clave. */
import type { Condition } from '@/lib/form-schema';
import type { ConditionMemory } from './condition-builder';
import { conditionKey, type DraftNode } from './condition-draft';

function renameNode<Node extends DraftNode>(node: Node, from: string, to: string): Node {
  if (node.kind === 'group') {
    return { ...node, children: node.children.map((child) => renameNode(child, from, to)) };
  }
  return node.fieldKey === from ? { ...node, fieldKey: to } : node;
}

function renameIn(condition: Condition, from: string, to: string): Condition {
  if ('all' in condition) return { all: condition.all.map((child) => renameIn(child, from, to)) };
  if ('any' in condition) return { any: condition.any.map((child) => renameIn(child, from, to)) };
  return condition.fieldKey === from ? { ...condition, fieldKey: to } : condition;
}

function renameKeyString(key: string, from: string, to: string): string {
  const condition = JSON.parse(key) as Condition | null;
  return conditionKey(condition ? renameIn(condition, from, to) : undefined);
}

export function renameInMemory(memory: ConditionMemory, from: string, to: string): ConditionMemory {
  const { draft, propKey, emittedKey } = memory;
  return {
    ...memory,
    draft: { ...draft, root: renameNode(draft.root, from, to) },
    propKey: renameKeyString(propKey, from, to),
    emittedKey: renameKeyString(emittedKey, from, to),
  };
}
