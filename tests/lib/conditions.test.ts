import { describe, expect, it } from 'vitest';
import { evaluate, incompatibleTarget, isEmpty, operatorsFor } from '@/lib/conditions';
import { fieldDefSchema, type Condition, type FieldDef } from '@/lib/form-schema';

const field = (input: Record<string, unknown>): FieldDef =>
  fieldDefSchema.parse({ label: 'x', ...input });

describe('isEmpty', () => {
  it.each([undefined, null, '', []])('%j es vacío', (value) => expect(isEmpty(value)).toBe(true));
  it.each([0, false, ' ', ['a']])('%j no es vacío', (value) => expect(isEmpty(value)).toBe(false));
});

describe('evaluate', () => {
  const answers = { n: 5, s: 'x', d: '2026-03-10', m: ['a', 'b'], no: false, empty: [] };
  const cases: [Condition, boolean][] = [
    [{ fieldKey: 'n', op: 'gt', value: 4 }, true],
    [{ fieldKey: 'n', op: 'gt', value: 5 }, false],
    [{ fieldKey: 'n', op: 'gte', value: 5 }, true],
    [{ fieldKey: 'n', op: 'lt', value: 6 }, true],
    [{ fieldKey: 'n', op: 'lte', value: 4 }, false],
    [{ fieldKey: 'n', op: 'gt', value: '4' }, false],
    [{ fieldKey: 'd', op: 'lt', value: '2026-04-01' }, true],
    [{ fieldKey: 's', op: 'eq', value: 'x' }, true],
    [{ fieldKey: 's', op: 'neq', value: 'x' }, false],
    [{ fieldKey: 's', op: 'in', value: ['y', 'x'] }, true],
    [{ fieldKey: 'm', op: 'eq', value: 'b' }, true],
    [{ fieldKey: 'm', op: 'neq', value: 'c' }, true],
    [{ fieldKey: 'm', op: 'in', value: ['c', 'a'] }, true],
    [{ fieldKey: 'm', op: 'in', value: ['c'] }, false],
    [{ fieldKey: 'no', op: 'answered' }, true],
    [{ fieldKey: 'empty', op: 'answered' }, false],
    [{ fieldKey: 'missing', op: 'neq', value: 'x' }, false],
    [{ fieldKey: 'constructor', op: 'answered' }, false],
    [
      {
        all: [
          { fieldKey: 'n', op: 'eq', value: 5 },
          { any: [{ fieldKey: 's', op: 'eq', value: 'no' }, { fieldKey: 'no', op: 'answered' }] },
        ],
      },
      true,
    ],
    [{ any: [{ all: [{ fieldKey: 'n', op: 'eq', value: 1 }] }] }, false],
  ];

  it.each(cases)('%j -> %s', (condition, expected) => {
    expect(evaluate(condition, answers)).toBe(expected);
  });
});

const targets = [
  field({ fieldKey: 'yes', type: 'yes_no' }),
  field({ fieldKey: 'num', type: 'nps' }),
  field({ fieldKey: 'text', type: 'short_text' }),
  field({ fieldKey: 'day', type: 'date' }),
];
const byKey = new Map(targets.map((item) => [item.fieldKey, item]));

describe('incompatibleTarget', () => {
  it.each<[Condition, string]>([
    [{ fieldKey: 'yes', op: 'eq', value: 'true' }, 'yes'],
    [{ fieldKey: 'num', op: 'in', value: [1, '2'] }, 'num'],
    [{ fieldKey: 'text', op: 'gt', value: 'a' }, 'text'],
    [{ fieldKey: 'day', op: 'gte', value: 'ayer' }, 'day'],
    [{ any: [{ fieldKey: 'num', op: 'lt', value: '3' }] }, 'num'],
  ])('rechaza %j', (condition, target) => {
    expect(incompatibleTarget(condition, byKey)).toBe(target);
  });

  it.each<Condition>([
    { fieldKey: 'yes', op: 'neq', value: false },
    { fieldKey: 'num', op: 'gte', value: 9 },
    { fieldKey: 'day', op: 'lt', value: '2026-01-01' },
    { fieldKey: 'text', op: 'answered' },
    { fieldKey: 'desconocido', op: 'eq', value: 1 },
  ])('acepta %j', (condition) => {
    expect(incompatibleTarget(condition, byKey)).toBeUndefined();
  });
});

describe('operatorsFor', () => {
  const basic = ['eq', 'neq', 'in', 'answered'];
  it('los comparativos solo en número, escala, NPS y fecha', () => {
    const compare = ['eq', 'neq', 'in', 'gt', 'gte', 'lt', 'lte', 'answered'];
    expect(operatorsFor(field({ fieldKey: 'a', type: 'number' }))).toEqual(compare);
    expect(operatorsFor(field({ fieldKey: 'a', type: 'scale', min: 1, max: 5 }))).toEqual(compare);
    expect(operatorsFor(field({ fieldKey: 'a', type: 'nps' }))).toEqual(compare);
    expect(operatorsFor(field({ fieldKey: 'a', type: 'date' }))).toEqual(compare);
    for (const type of ['short_text', 'long_text', 'email', 'phone', 'yes_no']) {
      expect(operatorsFor(field({ fieldKey: 'a', type }))).toEqual(basic);
    }
    const choice = field({ fieldKey: 'a', type: 'multi_choice', options: ['x'] });
    expect(operatorsFor(choice)).toEqual(basic);
  });
});
