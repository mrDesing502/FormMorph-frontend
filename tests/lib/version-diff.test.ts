import { describe, expect, it } from 'vitest';
import { fieldDefSchema, type FieldDef } from '@/lib/form-schema';
import { diffVersions, isSameContent } from '@/lib/version-diff';

const field = (fieldKey: string, extra: Record<string, unknown> = {}): FieldDef =>
  fieldDefSchema.parse({ fieldKey, type: 'short_text', label: fieldKey, ...extra });
const version = (fields: FieldDef[], consentText?: string) => ({
  fields,
  settings: consentText ? { consentText } : {},
});
const diff = (before: FieldDef[], after: FieldDef[]) =>
  diffVersions(version(before), version(after));
const keys = (items: { field: FieldDef }[]) => items.map((item) => item.field.fieldKey);
const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((key) => field(key)) as [
  FieldDef,
  FieldDef,
  FieldDef,
  FieldDef,
];

describe('diffVersions', () => {
  it('añadir o quitar al inicio no marca movidas a las demás', () => {
    const added = diff([a, b, c], [d, a, b, c]);
    expect(keys(added.added)).toEqual(['d']);
    expect(added.moved).toEqual([]);
    const removed = diff([a, b, c], [b, c]);
    expect(keys(removed.removed)).toEqual(['a']);
    expect(removed.moved).toEqual([]);
  });

  it('marca solo la pregunta que cambió de lugar', () => {
    const result = diff([a, b, c, d], [d, a, b, c]);
    expect(result.moved).toEqual([{ field: d, from: 4, to: 1 }]);
    expect(result.changed).toEqual([]);
  });

  it('detecta cada tipo de cambio', () => {
    const before = field('x', { type: 'number', label: 'Antes', min: 0, max: 10 });
    const after = field('x', {
      type: 'scale',
      label: 'Después',
      min: 1,
      max: 10,
      required: true,
      sensitive: true,
      requiredIf: { fieldKey: 'a', op: 'answered' },
    });
    expect(diff([before], [after]).changed[0]?.changes.map((change) => change.kind)).toEqual([
      'label',
      'type',
      'required',
      'sensitive',
      'min',
      'requiredIf',
    ]);
  });

  it('distingue opciones añadidas, quitadas y reordenadas', () => {
    const choice = (options: string[]) => field('x', { type: 'single_choice', options });
    const change = (from: string[], to: string[]) =>
      diff([choice(from)], [choice(to)]).changed[0]?.changes[0];
    expect(change(['1', '2'], ['0', '1'])).toMatchObject({
      added: ['0'],
      removed: ['2'],
      reordered: false,
    });
    expect(change(['1', '2'], ['2', '1'])).toMatchObject({ added: [], reordered: true });
  });

  it('compara condiciones por contenido, no por orden de claves', () => {
    const one = field('x', { visibleIf: { all: [{ fieldKey: 'a', op: 'eq', value: 'si' }] } });
    const same: FieldDef = { ...one, visibleIf: { all: [{ value: 'si', op: 'eq', fieldKey: 'a' }] } };
    expect(isSameContent(diff([one], [same]))).toBe(true);
    const other: FieldDef = { ...one, visibleIf: { any: [{ fieldKey: 'a', op: 'answered' }] } };
    expect(diff([one], [other]).changed[0]?.changes[0]?.kind).toBe('visibleIf');
  });

  it('informa el cambio del consentimiento', () => {
    const result = diffVersions(version([a], 'Uno'), version([a]));
    expect(result.consent).toEqual({ before: 'Uno', after: undefined });
    expect(isSameContent(result)).toBe(false);
  });
});
