import { describe, expect, it } from 'vitest';
import { validateAnswers, visibleFields } from '@/lib/answers';
import { fieldDefSchema, type FieldDef } from '@/lib/form-schema';

const field = (input: Record<string, unknown>): FieldDef =>
  fieldDefSchema.parse({ label: 'x', ...input });

const fields = [
  field({ fieldKey: 'resolved', type: 'yes_no', required: true }),
  field({
    fieldKey: 'why',
    type: 'short_text',
    visibleIf: { fieldKey: 'resolved', op: 'eq', value: false },
    requiredIf: { fieldKey: 'resolved', op: 'eq', value: false },
  }),
  field({ fieldKey: 'detail', type: 'short_text', visibleIf: { fieldKey: 'why', op: 'answered' } }),
  field({ fieldKey: 'score', type: 'nps' }),
  field({ fieldKey: 'color', type: 'single_choice', options: ['red', 'blue'] }),
  field({ fieldKey: 'tags', type: 'multi_choice', options: ['a', 'b'] }),
  field({ fieldKey: 'mail', type: 'email', sensitive: true }),
];

const submit = (answers: Record<string, unknown>) => validateAnswers(fields, answers);
const one = (def: Record<string, unknown>, value: unknown) =>
  validateAnswers([field({ fieldKey: 'f', ...def })], { f: value }).ok;

describe('visibleFields', () => {
  const keys = (answers: Record<string, unknown>) =>
    visibleFields(fields, answers).map((item) => item.fieldKey);

  it('oculta en cadena: la respuesta de un campo oculto no cuenta', () => {
    expect(keys({ resolved: true, why: 'x' })).toEqual(['resolved', 'score', 'color', 'tags', 'mail']);
    expect(keys({ resolved: false, why: 'x' })).toContain('detail');
  });
});

describe('validateAnswers', () => {
  it('descarta campos ocultos (en cadena) y desconocidos', () => {
    expect(submit({ resolved: true, why: 'x', detail: 'y', other: 1 })).toEqual({
      ok: true,
      answers: { resolved: true },
    });
  });

  it('exige required y requiredIf; los vacíos cuentan como sin respuesta', () => {
    expect(submit({ resolved: false, why: '' })).toEqual({
      ok: false,
      errors: [{ fieldKey: 'why', code: 'REQUIRED' }],
    });
    expect(submit({ resolved: null })).toEqual({
      ok: false,
      errors: [{ fieldKey: 'resolved', code: 'REQUIRED' }],
    });
    expect(submit({ resolved: true, color: '', tags: [], mail: null })).toEqual({
      ok: true,
      answers: { resolved: true },
    });
  });

  it.each([
    ['score', 11],
    ['score', '5'],
    ['color', 'green'],
    ['tags', ['a', 'a']],
    ['tags', ['z']],
    ['mail', 'no-es-email'],
  ])('rechaza %s = %j', (fieldKey, value) => {
    expect(submit({ resolved: true, [fieldKey]: value })).toEqual({
      ok: false,
      errors: [{ fieldKey, code: 'INVALID' }],
    });
  });

  it('devuelve los errores en el orden de los campos', () => {
    expect(submit({ score: 11, mail: 'x' })).toEqual({
      ok: false,
      errors: [
        { fieldKey: 'resolved', code: 'REQUIRED' },
        { fieldKey: 'score', code: 'INVALID' },
        { fieldKey: 'mail', code: 'INVALID' },
      ],
    });
  });

  it('no confunde un fieldKey del prototipo con una respuesta', () => {
    const defs = [field({ fieldKey: 'constructor', type: 'short_text' })];
    expect(validateAnswers(defs, {})).toEqual({ ok: true, answers: {} });
  });

  it('email igual que ajv-formats', () => {
    const def = { type: 'email' };
    for (const ok of ['ana@example.com', 'A.b+c@sub.dominio.gt']) expect(one(def, ok)).toBe(true);
    for (const bad of ['ana@localhost', 'a..b@x.com', 'ana@x-.com', ' ana@x.com', 'añ@x.com', 5]) {
      expect(one(def, bad)).toBe(false);
    }
  });

  it('fecha real de calendario', () => {
    const def = { type: 'date' };
    for (const ok of ['2026-01-31', '2024-02-29', '2000-02-29']) expect(one(def, ok)).toBe(true);
    for (const bad of ['2026-02-29', '1900-02-29', '2026-04-31', '2026-13-01', '2026-1-1']) {
      expect(one(def, bad)).toBe(false);
    }
  });

  it('números, escalas y NPS', () => {
    const number = { type: 'number', min: 0, max: 10 };
    expect([0, 2.5, 10].map((v) => one(number, v))).toEqual([true, true, true]);
    expect([-1, 11, '3', NaN, Infinity].map((v) => one(number, v))).not.toContain(true);
    const scale = { type: 'scale', min: 1, max: 5 };
    expect([1, 5].map((v) => one(scale, v))).toEqual([true, true]);
    expect([0, 6, 2.5].map((v) => one(scale, v))).not.toContain(true);
    expect([0, 10].map((v) => one({ type: 'nps' }, v))).toEqual([true, true]);
    expect([-1, 1.5].map((v) => one({ type: 'nps' }, v))).not.toContain(true);
  });

  it('tipos de texto, sí/no y múltiple', () => {
    for (const type of ['short_text', 'long_text', 'phone']) {
      expect(one({ type }, 'hola')).toBe(true);
      expect(one({ type }, 1)).toBe(false);
    }
    expect(one({ type: 'yes_no' }, 'true')).toBe(false);
    expect(one({ type: 'multi_choice', options: ['a'] }, 'a')).toBe(false);
  });
});
