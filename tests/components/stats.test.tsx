import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FieldStatCard, type FieldStatCardProps } from '@/components/stats/field-stat-card';
import { SuppressedState } from '@/components/stats/suppressed-state';
import type { FieldDef } from '@/lib/form-schema';

const base = { fieldKey: 'p', label: 'Pregunta', required: false, sensitive: false };
const odd: FieldDef = {
  ...base,
  type: 'single_choice',
  options: ['constructor', 'toString', '__proto__', 'Normal'],
};
const scale: FieldDef = { ...base, type: 'scale', min: 1, max: 3 };
const number: FieldDef = { ...base, type: 'number' };

const card = (props: Partial<FieldStatCardProps> & { field: FieldDef }) =>
  render(<FieldStatCard stat={undefined} anonymous={false} total={20} {...props} />);
const openTable = async () => {
  await userEvent.click(screen.getByRole('button', { name: /Ver tabla/ }));
  return within(screen.getByRole('table'))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );
};
const HIDDEN = 'Oculto por privacidad';

describe('FieldStatCard', () => {
  it('en anónimo una opción ausente está oculta, aunque su nombre exista en Object', async () => {
    card({ field: odd, anonymous: true, stat: { counts: { Normal: 10 } } });
    expect(screen.getByRole('list').textContent).not.toMatch(/\b0\b/);
    expect(document.body.textContent).not.toMatch(/sin responder/i);
    expect(await openTable()).toEqual([
      ['constructor', HIDDEN],
      ['toString', HIDDEN],
      ['__proto__', HIDDEN],
      ['Normal', '10', '50 %'],
    ]);
  });

  it('en un formulario normal cuenta la opción «constructor»', async () => {
    card({ field: odd, stat: { counts: { constructor: 5 } } });
    expect((await openTable())[0]).toEqual(['constructor', '5', '25 %']);
  });

  it('sí/no se traduce y el ausente no es 0 en anónimo', async () => {
    card({ field: { ...base, type: 'yes_no' }, anonymous: true, stat: { counts: { true: 15 } } });
    expect(await openTable()).toEqual([
      ['Sí', '15', '75 %'],
      ['No', HIDDEN],
    ]);
  });

  it.each([false, true])('rellena la escala (anónimo: %s)', async (anonymous) => {
    card({
      field: scale,
      anonymous,
      stat: { avg: 2, distribution: [{ min: 2, max: 2, count: 8 }] },
    });
    const empty = anonymous ? HIDDEN : '0';
    expect(await openTable()).toEqual([
      ['1', empty],
      ['2', '8'],
      ['3', empty],
    ]);
  });

  it('en números solo el último rango incluye el máximo', async () => {
    card({
      field: number,
      stat: {
        avg: 15,
        distribution: [
          { min: 10, max: 20, count: 6 },
          { min: 20, max: 30, count: 5 },
          { min: 40, max: 40, count: 5 },
        ],
      },
    });
    expect((await openTable()).map(([label]) => label)).toEqual([
      '10 a menos de 20',
      '20 a menos de 30',
      '40',
    ]);
  });

  it('avisa cuando no hay respuestas o la distribución está oculta', () => {
    const { unmount } = card({ field: number, stat: { avg: null, distribution: [] } });
    expect(screen.getByText('Sin respuestas')).toBeInTheDocument();
    unmount();
    card({ field: scale, anonymous: true, stat: { avg: 2, distribution: [] } });
    expect(screen.getByText(/distribución está oculta/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('NPS con signo y nombres de grupo', () => {
    card({
      field: { ...base, type: 'nps' },
      stat: { nps: 24.6, promoters: 10, passives: 5, detractors: 5 },
    });
    expect(screen.getByText('+25')).toBeInTheDocument();
    for (const group of [/Detractores/, /Pasivos/, /Promotores/]) {
      expect(screen.getByText(group)).toBeInTheDocument();
    }
  });

  it('texto muestra la tasa de respuesta', () => {
    card({ field: { ...base, type: 'email' }, stat: { answeredRate: 0.634 } });
    expect(screen.getByText('63 %')).toBeInTheDocument();
  });

  it.each([
    [{ ...base, type: 'nps' as const }, true, HIDDEN],
    [{ ...base, type: 'nps' as const }, false, 'Sin datos'],
    [{ ...base, type: 'nps' as const, sensitive: true }, true, /datos sensibles no se analizan/],
  ])('explica por qué falta la estadística', (field, anonymous, text) => {
    card({ field, anonymous });
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\b0\b/);
  });

  it('el estado protegido no muestra un 0', () => {
    render(<SuppressedState />);
    expect(screen.getByText(/al llegar a 5 respuestas/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\b0\b/);
  });

  it.each([
    [false, '20 a 30'],
    [true, '20–30'],
  ])('el último rango visible (anónimo: %s) no inventa si incluye el máximo', async (anonymous, last) => {
    card({
      field: number,
      anonymous,
      stat: {
        avg: 15,
        distribution: [
          { min: 10, max: 20, count: 6 },
          { min: 20, max: 30, count: 5 },
        ],
      },
    });
    expect((await openTable()).map((row) => row[0])).toEqual(['10 a menos de 20', last]);
  });
});
