/**
 * Réplica de `forms/field-types.ts`, `forms/schemas.ts` y `assertValidFields` del backend.
 * Si el backend cambia, este archivo cambia con él.
 */
import { z } from 'zod';
import { incompatibleTarget } from './conditions';

export const FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
export const MAX_FIELD_KEY = 40;
export const MAX_CONDITION_DEPTH = 4;
export const MAX_CONDITION_CHILDREN = 20;
export const MAX_CONDITION_IN_VALUES = 100;
/** Opciones y valores de una condición. */
export const MAX_TEXT = 200;
export const MAX_LABEL = 500;
export const MAX_TITLE = 200;
export const MAX_CONSENT = 2000;
export const MAX_FIELDS = 100;
export const MAX_OPTIONS = 100;
export const SCALE_MIN = -100;
export const SCALE_MAX = 100;

export type ConditionScalar = string | number | boolean;

export type Condition =
  | { fieldKey: string; op: 'eq' | 'neq'; value: ConditionScalar }
  | { fieldKey: string; op: 'in'; value: ConditionScalar[] }
  | { fieldKey: string; op: 'gt' | 'gte' | 'lt' | 'lte'; value: string | number }
  | { fieldKey: string; op: 'answered' }
  | { all: Condition[] }
  | { any: Condition[] };

export const fieldKeySchema = z.string().regex(FIELD_KEY_PATTERN, 'fieldKey inválido');

const scalar = z.union([z.string().max(MAX_TEXT), z.number(), z.boolean()]);

const leafSchema = z.discriminatedUnion('op', [
  z.strictObject({ fieldKey: fieldKeySchema, op: z.enum(['eq', 'neq']), value: scalar }),
  z.strictObject({
    fieldKey: fieldKeySchema,
    op: z.literal('in'),
    value: z.array(scalar).min(1).max(MAX_CONDITION_IN_VALUES),
  }),
  z.strictObject({
    fieldKey: fieldKeySchema,
    op: z.enum(['gt', 'gte', 'lt', 'lte']),
    value: z.union([z.string().max(MAX_TEXT), z.number()]),
  }),
  z.strictObject({ fieldKey: fieldKeySchema, op: z.literal('answered') }),
]);

// Por niveles (sin `z.lazy`): un JSON muy anidado no puede agotar la pila.
function conditionOfDepth(depth: number): z.ZodType<Condition> {
  if (depth === 0) return leafSchema;
  const children = z.array(conditionOfDepth(depth - 1)).min(1).max(MAX_CONDITION_CHILDREN);
  return z.union([leafSchema, z.strictObject({ all: children }), z.strictObject({ any: children })]);
}

export const conditionSchema = conditionOfDepth(MAX_CONDITION_DEPTH);

/** Campos a los que apunta una condición. */
export function conditionFieldKeys(condition: Condition): string[] {
  if ('all' in condition) return condition.all.flatMap(conditionFieldKeys);
  if ('any' in condition) return condition.any.flatMap(conditionFieldKeys);
  return [condition.fieldKey];
}

const base = {
  fieldKey: fieldKeySchema,
  label: z.string().trim().min(1).max(MAX_LABEL),
  required: z.boolean().default(false),
  sensitive: z.boolean().default(false),
  visibleIf: conditionSchema.optional(),
  requiredIf: conditionSchema.optional(),
};

const simple = <T extends string>(type: T) => z.strictObject({ ...base, type: z.literal(type) });

const choice = <T extends string>(type: T) =>
  z.strictObject({
    ...base,
    type: z.literal(type),
    options: z
      .array(z.string().trim().min(1).max(MAX_TEXT))
      .min(1)
      .max(MAX_OPTIONS)
      .refine((options) => new Set(options).size === options.length, 'Opciones repetidas'),
  });

const scaleBound = z.number().int().min(SCALE_MIN).max(SCALE_MAX);

export const fieldDefSchema = z.discriminatedUnion('type', [
  simple('short_text'),
  simple('long_text'),
  simple('email'),
  simple('phone'),
  simple('date'),
  simple('yes_no'),
  simple('nps'), // siempre 0–10
  choice('single_choice'),
  choice('multi_choice'),
  z
    .strictObject({
      ...base,
      type: z.literal('number'),
      min: z.number().optional(),
      max: z.number().optional(),
    })
    .refine(({ min, max }) => min === undefined || max === undefined || min < max, {
      message: 'min debe ser menor que max',
      path: ['min'],
    }),
  z
    .strictObject({ ...base, type: z.literal('scale'), min: scaleBound, max: scaleBound })
    .refine(({ min, max }) => min < max, { message: 'min debe ser menor que max', path: ['min'] }),
]);

export type FieldDef = z.infer<typeof fieldDefSchema>;
export type FieldType = FieldDef['type'];

export const titleSchema = z.string().trim().min(1).max(MAX_TITLE);

export const settingsSchema = z.strictObject({
  consentText: z.string().trim().min(1).max(MAX_CONSENT).optional(),
});

export const draftSchema = z.strictObject({
  fields: z.array(fieldDefSchema).max(MAX_FIELDS),
  settings: settingsSchema.default({}),
});

export type FormSettings = z.infer<typeof settingsSchema>;
export type Draft = z.infer<typeof draftSchema>;

export interface FieldProblem {
  fieldKey: string;
  code: 'DUPLICATE_FIELD_KEY' | 'INVALID_CONDITION';
  target?: string;
  reason?: 'not_previous' | 'incompatible';
}

function leaves(condition: Condition): Extract<Condition, { fieldKey: string }>[] {
  if ('all' in condition) return condition.all.flatMap(leaves);
  if ('any' in condition) return condition.any.flatMap(leaves);
  return [condition];
}

/**
 * Como `assertValidFields`, pero devuelve todos los problemas en vez de lanzar el primero.
 * Las condiciones solo pueden mirar campos anteriores.
 */
export function validateFields(fields: readonly FieldDef[]): FieldProblem[] {
  const previous = new Map<string, FieldDef>();
  const problems = new Map<string, FieldProblem>();
  const add = (problem: FieldProblem) => problems.set(JSON.stringify(problem), problem);

  for (const field of fields) {
    const { fieldKey, visibleIf, requiredIf } = field;
    const duplicated = previous.has(fieldKey);
    if (duplicated) add({ fieldKey, code: 'DUPLICATE_FIELD_KEY' });
    for (const condition of [visibleIf, requiredIf]) {
      if (!condition) continue;
      for (const leaf of leaves(condition)) {
        const target = leaf.fieldKey;
        const reason = !previous.has(target)
          ? 'not_previous'
          : incompatibleTarget(leaf, previous) !== undefined
            ? 'incompatible'
            : undefined;
        if (reason) add({ fieldKey, code: 'INVALID_CONDITION', target, reason });
      }
    }
    if (!duplicated) previous.set(fieldKey, field);
  }
  return [...problems.values()];
}
