import { describe, expect, it } from 'vitest';
import { newFieldKey, renameFieldKey } from '@/lib/field-key';
import { fieldKeySchema, validateFields } from '@/lib/form-schema';
import { allTypesDraft } from '../features/forms.fixtures';

describe('newFieldKey', () => {
  it('usa el texto sin acentos y un sufijo de 4', () => {
    expect(newFieldKey([], '¿Cómo te atendió el Señor?')).toMatch(
      /^como_te_atendio_el_senor_[a-z0-9]{4}$/,
    );
  });

  it.each([undefined, '', '¿?', '123', '___'])('sin texto útil (%j) usa «pregunta»', (label) => {
    expect(newFieldKey([], label)).toMatch(/^pregunta_[a-z0-9]{4}$/);
  });

  it('siempre cumple el formato del backend', () => {
    for (const label of ['9 razones para volver', 'a'.repeat(200), `${'ab '.repeat(30)}`]) {
      const key = newFieldKey([], label);
      expect(fieldKeySchema.safeParse(key).success).toBe(true);
    }
    expect(newFieldKey([], '9 razones')).toMatch(/^razones_/);
  });

  it('no repite una clave existente ni la de otra llamada', () => {
    const keys = new Set<string>();
    for (let i = 0; i < 200; i++) keys.add(newFieldKey(keys, 'Edad'));
    expect(keys.size).toBe(200);
  });
});

describe('renameFieldKey', () => {
  it('cambia el campo y las referencias sin tocar el original', () => {
    const { fields } = allTypesDraft();
    const renamed = renameFieldKey(fields, 'resuelto', 'solucionado');
    expect(renamed.map((f) => f.fieldKey)).toContain('solucionado');
    expect(renamed.at(-1)?.visibleIf).toEqual({ fieldKey: 'solucionado', op: 'eq', value: true });
    expect(fields.at(-1)?.visibleIf).toMatchObject({ fieldKey: 'resuelto' });
    expect(validateFields(renamed)).toEqual([]);
  });

  it('recorre grupos anidados y requiredIf', () => {
    const fields = allTypesDraft().fields.slice(0, 2);
    const last = fields[1];
    if (!last) throw new Error('falta');
    last.requiredIf = { all: [{ any: [{ fieldKey: 'nombre', op: 'answered' }] }] };
    expect(renameFieldKey(fields, 'nombre', 'quien')[1]?.requiredIf).toEqual({
      all: [{ any: [{ fieldKey: 'quien', op: 'answered' }] }],
    });
  });

  it('rechaza una clave inválida o ya usada', () => {
    const { fields } = allTypesDraft();
    expect(() => renameFieldKey(fields, 'nombre', 'Mal nombre')).toThrow();
    expect(() => renameFieldKey(fields, 'nombre', 'correo')).toThrow();
    expect(renameFieldKey(fields, 'nombre', 'nombre')).toEqual(fields);
  });
});
