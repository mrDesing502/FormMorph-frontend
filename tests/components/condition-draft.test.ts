import { describe, expect, it } from 'vitest';
import {
  fromCondition,
  newGroup,
  newRule,
  ruleIssue,
  toCondition,
  type DraftRule,
} from '@/components/conditions/condition-draft';
import { withField, withOperator } from '@/components/conditions/condition-edits';
import { incompatibleTarget } from '@/lib/conditions';
import { conditionSchema, fieldDefSchema, type Condition, type FieldDef } from '@/lib/form-schema';

const fields = [
  { fieldKey: 'nombre', label: 'Nombre', type: 'short_text' },
  { fieldKey: 'edad', label: 'Edad', type: 'number' },
  { fieldKey: 'alta', label: 'Alta', type: 'date' },
  { fieldKey: 'acepta', label: 'Acepta', type: 'yes_no' },
  {
    fieldKey: 'color',
    label: 'Color',
    type: 'single_choice',
    options: ['Rojo', 'Azul'],
  },
  {
    fieldKey: 'gustos',
    label: 'Gustos',
    type: 'multi_choice',
    options: ['Té', 'Café'],
  },
].map((input) => fieldDefSchema.parse(input));
const byKey = new Map(fields.map((field) => [field.fieldKey, field]));
const get = (key: string) => byKey.get(key) as FieldDef;
const [name, age, date, color] = [get('nombre'), get('edad'), get('alta'), get('color')];

const leaf: Condition = { fieldKey: 'edad', op: 'gte', value: 18 };
const deep: Condition = {
  all: [
    {
      any: [{ all: [{ any: [leaf, { fieldKey: 'nombre', op: 'eq', value: '' }] }] }],
    },
    { fieldKey: 'alta', op: 'lt', value: '2026-01-31' },
    { fieldKey: 'acepta', op: 'neq', value: false },
    { fieldKey: 'color', op: 'in', value: ['Rojo', 'Azul'] },
    { fieldKey: 'gustos', op: 'answered' },
  ],
};

const rule = (patch: Partial<DraftRule>): DraftRule => ({
  ...newRule(),
  ...patch,
});

describe('condition-draft', () => {
  it.each<[string, Condition | undefined]>([
    ['sin condición', undefined],
    ['hoja suelta', leaf],
    ['grupo de una regla', { any: [leaf] }],
    ['cuatro niveles', deep],
  ])('ida y vuelta sin pérdida: %s', (_, condition) => {
    const result = toCondition(fromCondition(condition), byKey);
    expect(result).toEqual({ complete: true, condition });
    if (result.complete && result.condition) {
      expect(conditionSchema.parse(result.condition)).toEqual(result.condition);
      expect(incompatibleTarget(result.condition, byKey)).toBeUndefined();
    }
  });

  it('no produce condición con reglas o grupos a medias', () => {
    for (const child of [newRule(), rule({ fieldKey: 'edad', op: 'eq' }), newGroup([])]) {
      expect(toCondition({ root: newGroup([child]), bare: true }, byKey)).toEqual({
        complete: false,
      });
    }
  });

  it.each<[Condition, string]>([
    [{ fieldKey: 'otra', op: 'answered' }, 'missing_field'],
    [{ fieldKey: 'color', op: 'eq', value: 'Verde' }, 'missing_option'],
    [{ fieldKey: 'color', op: 'in', value: ['Rojo', 'Verde'] }, 'missing_option'],
    [{ fieldKey: 'nombre', op: 'gt', value: 'a' }, 'bad_operator'],
    [{ fieldKey: 'edad', op: 'eq', value: 'diez' }, 'bad_value'],
  ])('detecta la referencia rota %j', (condition, issue) => {
    const [child] = fromCondition(condition).root.children;
    expect(ruleIssue(child as DraftRule, byKey)).toBe(issue);
    expect(toCondition(fromCondition(condition), byKey)).toEqual({
      complete: false,
    });
  });

  it('conserva el valor solo si sigue siendo compatible', () => {
    const numeric = rule({ fieldKey: 'edad', op: 'gt', value: 5 });
    expect(withOperator(numeric, age, 'lte').value).toBe(5);
    expect(withOperator(numeric, age, 'in').value).toMatchObject([{ value: 5 }]);
    expect(withField(numeric, name)).toMatchObject({
      op: 'eq',
      value: undefined,
    });
    expect(withField(numeric, date)).toMatchObject({
      op: 'gt',
      value: undefined,
    });
    const text = rule({ fieldKey: 'nombre', op: 'eq', value: 'Rojo' });
    expect(withField(text, color).value).toBe('Rojo');
    expect(withOperator(text, name, 'answered').value).toBeUndefined();
  });
});
