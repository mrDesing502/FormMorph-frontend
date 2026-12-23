import { describe, expect, it } from 'vitest';
import { describeCondition } from '@/lib/describe-condition';
import { fieldDefSchema, type Condition } from '@/lib/form-schema';

const fields = [
  { fieldKey: 'fuma', type: 'yes_no', label: '¿Fumas?' },
  { fieldKey: 'edad', type: 'number', label: 'Edad' },
  { fieldKey: 'fecha', type: 'date', label: 'Fecha' },
  { fieldKey: 'motivos', type: 'multi_choice', label: 'Motivos', options: ['Precio', 'Trato'] },
].map((field) => fieldDefSchema.parse(field));

const text = (condition: Condition) => describeCondition(condition, fields);

describe('describeCondition', () => {
  it('usa el texto de la pregunta y Sí o No', () => {
    expect(text({ fieldKey: 'fuma', op: 'eq', value: true })).toBe('Si “¿Fumas?” es Sí');
    expect(text({ fieldKey: 'fuma', op: 'neq', value: false })).toBe('Si “¿Fumas?” no es No');
  });

  it('adapta el verbo al tipo', () => {
    expect(text({ fieldKey: 'edad', op: 'gte', value: 18 })).toBe(
      'Si “Edad” es mayor o igual que 18',
    );
    expect(text({ fieldKey: 'fecha', op: 'lt', value: '2026-03-01' })).toMatch(
      /^Si “Fecha” es antes del 1 mar.*2026$/,
    );
    expect(text({ fieldKey: 'motivos', op: 'eq', value: 'Precio' })).toBe(
      'Si “Motivos” incluye “Precio”',
    );
    expect(text({ fieldKey: 'motivos', op: 'in', value: ['Precio', 'Trato'] })).toBe(
      'Si “Motivos” incluye alguna de estas (“Precio” o “Trato”)',
    );
  });

  it('agrupa con paréntesis los grupos anidados', () => {
    expect(
      text({
        all: [
          { fieldKey: 'fuma', op: 'eq', value: true },
          {
            any: [
              { fieldKey: 'edad', op: 'gt', value: 60 },
              { fieldKey: 'motivos', op: 'answered' },
            ],
          },
        ],
      }),
    ).toBe('Si “¿Fumas?” es Sí y (“Edad” es mayor que 60 o “Motivos” tiene respuesta)');
    expect(text({ any: [{ all: [{ fieldKey: 'edad', op: 'eq', value: 1 }] }] })).toBe(
      'Si “Edad” es 1',
    );
  });

  it('tolera una pregunta que no existe', () => {
    expect(text({ fieldKey: 'otra', op: 'answered' })).toBe(
      'Si una pregunta que ya no existe (otra) tiene respuesta',
    );
  });
});
