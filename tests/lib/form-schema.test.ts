import { describe, expect, it } from 'vitest';
import {
  conditionFieldKeys,
  draftSchema,
  fieldDefSchema,
  validateFields,
  type Condition,
  type FieldDef,
} from '@/lib/form-schema';
import { allTypesDraft } from '../features/forms.fixtures';

const text = (fieldKey: string, extra: object = {}): FieldDef =>
  fieldDefSchema.parse({ fieldKey, type: 'short_text', label: fieldKey, ...extra });
const answered = (fieldKey: string): Condition => ({ fieldKey, op: 'answered' });

describe('esquemas', () => {
  it('acepta los 11 tipos y pone los valores por defecto', () => {
    const { fields } = allTypesDraft();
    expect(new Set(fields.map((f) => f.type)).size).toBe(11);
    expect(text('a')).toMatchObject({ required: false, sensitive: false });
    expect(draftSchema.parse({ fields: [] }).settings).toEqual({});
  });

  it('rechaza definiciones inválidas y operadores de Mongo', () => {
    let deep: object = answered('a');
    for (let i = 0; i < 500; i++) deep = { all: [deep] };
    const base = { label: 'B' };
    const invalid = [
      { ...base, fieldKey: 'A', type: 'short_text' },
      { ...base, fieldKey: 'b', type: 'single_choice' },
      { ...base, fieldKey: 'b', type: 'multi_choice', options: ['x', 'x'] },
      { ...base, fieldKey: 'b', type: 'scale', min: 5, max: 5 },
      { ...base, fieldKey: 'b', type: 'number', min: 5, max: 1 },
      { ...base, fieldKey: 'b', type: 'nps', max: 5 },
      { ...base, fieldKey: 'b', type: 'short_text', label: '  ' },
      { ...base, fieldKey: 'b', type: 'short_text', visibleIf: { $where: '1' } },
      { ...base, fieldKey: 'b', type: 'short_text', visibleIf: answered('a.b') },
      {
        ...base,
        fieldKey: 'b',
        type: 'short_text',
        visibleIf: { fieldKey: 'a', op: 'eq', value: { $ne: 1 } },
      },
      { ...base, fieldKey: 'b', type: 'short_text', visibleIf: deep },
    ];
    for (const input of invalid) expect(fieldDefSchema.safeParse(input).success).toBe(false);
    expect(draftSchema.safeParse({ fields: [], extra: 1 }).success).toBe(false);
  });

  it('admite profundidad 4 y no 5', () => {
    let condition: object = answered('a');
    for (let i = 0; i < 4; i++) condition = { all: [condition] };
    const make = (visibleIf: object) =>
      fieldDefSchema.safeParse({ fieldKey: 'b', type: 'short_text', label: 'B', visibleIf }).success;
    expect(make(condition)).toBe(true);
    expect(make({ any: [condition] })).toBe(false);
  });

  it('conditionFieldKeys recorre los grupos', () => {
    expect(conditionFieldKeys({ all: [answered('a'), { any: [answered('b')] }] })).toEqual([
      'a',
      'b',
    ]);
  });
});

describe('validateFields', () => {
  it('sin problemas en un borrador válido', () => {
    expect(validateFields(allTypesDraft().fields)).toEqual([]);
  });

  it('devuelve todos los problemas, no solo el primero', () => {
    const fields = [
      text('a', { visibleIf: answered('a') }),
      text('a'),
      text('b', { requiredIf: answered('c') }),
      text('c', { visibleIf: { any: [answered('a'), answered('nada')] } }),
      text('d', { visibleIf: { fieldKey: 'a', op: 'gt', value: 1 } }),
    ];
    expect(validateFields(fields)).toEqual([
      { fieldKey: 'a', code: 'INVALID_CONDITION', target: 'a', reason: 'not_previous' },
      { fieldKey: 'a', code: 'DUPLICATE_FIELD_KEY' },
      { fieldKey: 'b', code: 'INVALID_CONDITION', target: 'c', reason: 'not_previous' },
      { fieldKey: 'c', code: 'INVALID_CONDITION', target: 'nada', reason: 'not_previous' },
      { fieldKey: 'd', code: 'INVALID_CONDITION', target: 'a', reason: 'incompatible' },
    ]);
  });

  it('no repite el mismo problema', () => {
    const fields = [
      text('a', { visibleIf: answered('z'), requiredIf: answered('z') }),
    ];
    expect(validateFields(fields)).toHaveLength(1);
  });
});
