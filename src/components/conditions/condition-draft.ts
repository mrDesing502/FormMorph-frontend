/** Modelo de edición de una condición: admite reglas a medias y conserva ids estables. */
import { operatorsFor, type Op } from '@/lib/conditions';
import {
  conditionSchema,
  MAX_CONDITION_IN_VALUES,
  MAX_TEXT,
  type Condition,
  type ConditionScalar,
  type FieldDef,
} from '@/lib/form-schema';

export interface DraftItem {
  id: string;
  value: ConditionScalar | undefined;
}

/** Un valor suelto, o una lista para `in`. `undefined` = todavía sin escribir. */
export type DraftValue = ConditionScalar | DraftItem[] | undefined;

export interface DraftRule {
  kind: 'rule';
  id: string;
  fieldKey: string | undefined;
  op: Op | undefined;
  value: DraftValue;
}

export interface DraftGroup {
  kind: 'group';
  id: string;
  mode: 'all' | 'any';
  children: DraftNode[];
}

export type DraftNode = DraftRule | DraftGroup;

export interface Draft {
  root: DraftGroup;
  /** Con una sola regla se emite como hoja, sin grupo alrededor. */
  bare: boolean;
}

export type RuleIssue =
  | 'no_field'
  | 'missing_field'
  | 'no_operator'
  | 'bad_operator'
  | 'no_value'
  | 'missing_option'
  | 'bad_value';

/** Referencias rotas: algo que antes servía y ya no. El resto es solo «falta completar». */
export const BROKEN_ISSUES: ReadonlySet<RuleIssue> = new Set([
  'missing_field',
  'bad_operator',
  'missing_option',
  'bad_value',
]);

let sequence = 0;
export const newId = () => `c${++sequence}`;

export const newRule = (): DraftRule => ({
  kind: 'rule',
  id: newId(),
  fieldKey: undefined,
  op: undefined,
  value: undefined,
});

export const newGroup = (children: DraftNode[] = [newRule()]): DraftGroup => ({
  kind: 'group',
  id: newId(),
  mode: 'all',
  children,
});

export const newItem = (value?: ConditionScalar): DraftItem => ({
  id: newId(),
  value,
});

function fromNode(condition: Condition): DraftNode {
  if ('all' in condition) return newGroup(condition.all.map(fromNode));
  if ('any' in condition) return { ...newGroup(condition.any.map(fromNode)), mode: 'any' };
  let value: DraftValue;
  if (condition.op === 'in') value = condition.value.map((item) => newItem(item));
  else if (condition.op !== 'answered') value = condition.value;
  return {
    kind: 'rule',
    id: newId(),
    fieldKey: condition.fieldKey,
    op: condition.op,
    value,
  };
}

export function fromCondition(condition: Condition | undefined): Draft {
  if (!condition) return { root: newGroup([]), bare: true };
  const node = fromNode(condition);
  return node.kind === 'group'
    ? { root: node, bare: false }
    : { root: newGroup([node]), bare: true };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function valueIssue(
  field: FieldDef,
  value: ConditionScalar | undefined,
): 'no_value' | 'missing_option' | 'bad_value' | undefined {
  if (value === undefined) return 'no_value';
  switch (field.type) {
    case 'yes_no':
      return typeof value === 'boolean' ? undefined : 'bad_value';
    case 'number':
    case 'scale':
    case 'nps':
      return typeof value === 'number' && Number.isFinite(value) ? undefined : 'bad_value';
    case 'single_choice':
    case 'multi_choice':
      if (typeof value !== 'string') return 'bad_value';
      return field.options.includes(value) ? undefined : 'missing_option';
    case 'date':
      return typeof value === 'string' && ISO_DATE.test(value) ? undefined : 'bad_value';
    default:
      return typeof value === 'string' && value.length <= MAX_TEXT ? undefined : 'bad_value';
  }
}

export function ruleIssue(
  rule: DraftRule,
  fields: ReadonlyMap<string, FieldDef>,
): RuleIssue | undefined {
  if (rule.fieldKey === undefined) return 'no_field';
  const field = fields.get(rule.fieldKey);
  if (!field) return 'missing_field';
  if (rule.op === undefined) return 'no_operator';
  if (!operatorsFor(field).includes(rule.op)) return 'bad_operator';
  if (rule.op === 'answered') return undefined;
  if (rule.op !== 'in') {
    return Array.isArray(rule.value) ? 'bad_value' : valueIssue(field, rule.value);
  }
  if (!Array.isArray(rule.value) || rule.value.length === 0) return 'no_value';
  if (rule.value.length > MAX_CONDITION_IN_VALUES) return 'bad_value';
  const issues = rule.value.map((item) => valueIssue(field, item.value));
  // Primero lo roto, para que no quede tapado por un hueco sin completar.
  return issues.find((issue) => issue && issue !== 'no_value') ?? issues.find(Boolean);
}

function toNode(node: DraftNode, fields: ReadonlyMap<string, FieldDef>): Condition | null {
  if (node.kind === 'group') {
    const children: Condition[] = [];
    for (const child of node.children) {
      const condition = toNode(child, fields);
      if (!condition) return null;
      children.push(condition);
    }
    if (children.length === 0) return null;
    return node.mode === 'all' ? { all: children } : { any: children };
  }
  const { fieldKey, op, value } = node;
  if (ruleIssue(node, fields) || fieldKey === undefined) return null;
  if (op === 'answered') return { fieldKey, op };
  const plain = Array.isArray(value) ? value.map((item) => item.value) : value;
  // `ruleIssue` ya comprobó la forma; el esquema lo confirma al final.
  return { fieldKey, op, value: plain } as Condition;
}

export type DraftResult =
  { complete: true; condition: Condition | undefined } | { complete: false };

export function toCondition(draft: Draft, fields: ReadonlyMap<string, FieldDef>): DraftResult {
  const { root, bare } = draft;
  const [first] = root.children;
  if (!first) return { complete: true, condition: undefined };
  const source = bare && root.children.length === 1 && first.kind === 'rule' ? first : root;
  const condition = toNode(source, fields);
  if (!condition || !conditionSchema.safeParse(condition).success) return { complete: false };
  return { complete: true, condition };
}

export function hasBrokenRule(node: DraftNode, fields: ReadonlyMap<string, FieldDef>): boolean {
  if (node.kind === 'group') return node.children.some((child) => hasBrokenRule(child, fields));
  const issue = ruleIssue(node, fields);
  return issue !== undefined && BROKEN_ISSUES.has(issue);
}

/** Igualdad sin importar el orden de las claves. */
export function conditionKey(condition: Condition | undefined): string {
  return JSON.stringify(condition ?? null, (_, value: unknown) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
      : value,
  );
}
