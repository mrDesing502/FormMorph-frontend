import { describe, expect, it } from 'vitest';
import {
  changeFieldType,
  createField,
  FIELD_GROUPS,
  FIELD_TYPE_NAMES,
  FIELD_TYPES,
} from '@/lib/field-types';
import { fieldDefSchema, type FieldDef } from '@/lib/form-schema';

describe('metadatos', () => {
  it('describe los 11 tipos y los agrupa una sola vez', () => {
    expect(FIELD_TYPE_NAMES).toHaveLength(11);
    expect(FIELD_GROUPS.flatMap((group) => group.types.map((meta) => meta.type)).sort()).toEqual(
      [...FIELD_TYPE_NAMES].sort(),
    );
    for (const type of FIELD_TYPE_NAMES) expect(FIELD_TYPES[type].name).not.toBe('');
  });
});

describe('createField', () => {
  it.each(FIELD_TYPE_NAMES)('%s nace válido', (type) => {
    const field = createField(type, []);
    expect(fieldDefSchema.parse(field)).toEqual(field);
    expect(field.label).toBe('Nueva pregunta');
  });
});

describe('changeFieldType', () => {
  const common = {
    fieldKey: 'canal',
    label: 'Canal',
    required: true,
    sensitive: true,
    visibleIf: { fieldKey: 'a', op: 'answered' as const },
    requiredIf: { fieldKey: 'b', op: 'answered' as const },
  };
  const source: FieldDef = { ...common, type: 'single_choice', options: ['Web', 'Local'] };

  it.each(FIELD_TYPE_NAMES)('a %s conserva lo común y queda válido', (type) => {
    const next = changeFieldType(source, type);
    expect(next).toMatchObject({ ...common, type });
    expect(fieldDefSchema.parse(next)).toEqual(next);
  });

  it('conserva opciones entre tipos de opción', () => {
    expect(changeFieldType(source, 'multi_choice')).toMatchObject({ options: ['Web', 'Local'] });
  });

  it('conserva min/max solo si sirven', () => {
    const number = (min?: number, max?: number) =>
      fieldDefSchema.parse({ fieldKey: 'n', type: 'number', label: 'N', min, max });
    expect(changeFieldType(number(0, 10), 'scale')).toMatchObject({ min: 0, max: 10 });
    for (const bad of [number(0.5, 3), number(0, 1000), number(3), number()]) {
      expect(changeFieldType(bad, 'scale')).toMatchObject({ min: 1, max: 5 });
    }
    const scale = changeFieldType(number(0, 10), 'scale');
    expect(changeFieldType(scale, 'number')).toMatchObject({ min: 0, max: 10 });
  });
});
