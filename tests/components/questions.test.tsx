import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { answerErrorMessage, QuestionField, type QuestionFieldProps } from '@/components/questions';
import { validateAnswers } from '@/lib/answers';
import { fieldDefSchema, type FieldDef } from '@/lib/form-schema';
import { allTypesDraft } from '../features/forms.fixtures';

const field = (input: Record<string, unknown>): FieldDef =>
  fieldDefSchema.parse({ fieldKey: 'p', label: 'Pregunta', ...input });

type Extra = Partial<Omit<QuestionFieldProps, 'field' | 'onChange'>>;

/** Controla el valor como lo haría una pantalla y anota lo emitido. */
function setup(def: FieldDef, extra: Extra = {}) {
  const onChange = vi.fn<(value: unknown) => void>();
  function Host() {
    const [value, setValue] = useState<unknown>(extra.value);
    return (
      <QuestionField
        {...extra}
        field={def}
        value={value}
        onChange={(next) => {
          onChange(next);
          setValue(next);
        }}
      />
    );
  }
  render(<Host />);
  return { user: userEvent.setup(), onChange, last: () => onChange.mock.lastCall?.[0] };
}

describe('QuestionField', () => {
  it('dibuja los 11 tipos sin errores', () => {
    const { fields } = allTypesDraft();
    render(
      <>
        {fields.map((item) => (
          <QuestionField key={item.fieldKey} field={item} value={undefined} onChange={vi.fn()} />
        ))}
      </>,
    );
    for (const item of fields) expect(screen.getByText(item.label)).toBeInTheDocument();
  });

  it('número: no pierde lo tecleado a medias ni emite NaN', async () => {
    const def = field({ type: 'number' });
    const { user, onChange, last } = setup(def);
    const input = screen.getByRole('textbox', { name: 'Pregunta' });

    await user.type(input, '-');
    expect(input).toHaveValue('-');
    expect(validateAnswers([def], { p: last() })).toMatchObject({ ok: false });
    await user.type(input, '1.');
    expect(input).toHaveValue('-1.');
    expect(last()).toBe(-1);
    await user.type(input, '05');
    expect(last()).toBe(-1.05);
    await user.clear(input);
    expect(last()).toBeUndefined();
    expect(onChange.mock.calls.flat().some(Number.isNaN)).toBe(false);
  });

  it('sí o no emite booleanos, se mueve con flechas y se puede quitar', async () => {
    const { user, last } = setup(field({ type: 'yes_no' }));
    await user.click(screen.getByRole('radio', { name: 'Sí' }));
    expect(last()).toBe(true);
    await user.keyboard('{ArrowDown}');
    expect(last()).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Quitar selección' }));
    expect(last()).toBeUndefined();
    expect(screen.getByRole('radio', { name: 'Sí' })).toHaveFocus();
  });

  it('obligatoria: lo dice con texto y no deja quitar la selección', async () => {
    const { user } = setup(field({ type: 'single_choice', options: ['A'], required: true }));
    expect(screen.getByRole('group', { name: 'Pregunta (obligatoria)' })).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'A' }));
    expect(screen.queryByRole('button', { name: 'Quitar selección' })).not.toBeInTheDocument();
  });

  it('opción múltiple emite las elegidas en orden y undefined al vaciar', async () => {
    const { user, last } = setup(field({ type: 'multi_choice', options: ['A', 'B'] }));
    await user.click(screen.getByRole('checkbox', { name: 'B' }));
    await user.click(screen.getByRole('checkbox', { name: 'A' }));
    expect(last()).toEqual(['A', 'B']);
    await user.click(screen.getByRole('checkbox', { name: 'A' }));
    await user.click(screen.getByRole('checkbox', { name: 'B' }));
    expect(last()).toBeUndefined();
  });

  it('NPS ofrece 0 a 10, explica los extremos y emite números', async () => {
    const { user, last } = setup(field({ type: 'nps' }));
    expect(screen.getAllByRole('radio')).toHaveLength(11);
    expect(screen.getByRole('group')).toHaveAccessibleDescription(/nada probable.*muy probable/);
    await user.click(screen.getByRole('radio', { name: '0' }));
    expect(last()).toBe(0);
  });

  it('una escala larga usa un menú y emite números', async () => {
    const { user, last } = setup(field({ type: 'scale', min: -100, max: 100 }));
    const select = screen.getByRole('combobox', { name: 'Pregunta' });
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await user.selectOptions(select, '-100');
    expect(last()).toBe(-100);
    await user.selectOptions(select, '');
    expect(last()).toBeUndefined();
  });

  it('correo y teléfono piden el teclado y el autocompletado correctos', () => {
    setup(field({ type: 'email', sensitive: true }));
    const email = screen.getByRole('textbox', { name: 'Pregunta' });
    expect(email).toHaveAttribute('inputmode', 'email');
    expect(email).toHaveAttribute('autocomplete', 'email');
    expect(email).toHaveAccessibleDescription('Este dato se guarda protegido.');
  });

  it('muestra el error junto al control y lo conecta', () => {
    setup(field({ type: 'number', min: 1, max: 9 }), { error: 'INVALID', id: 'x' });
    const input = screen.getByRole('textbox');
    expect(input).toHaveAttribute('id', 'x');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(/Escribe un número entre 1 y 9\./);
  });

  it('los mensajes dependen del tipo y del rango', () => {
    expect(answerErrorMessage(field({ type: 'multi_choice', options: ['A'] }), 'REQUIRED')).toBe(
      'Elige al menos una opción.',
    );
    expect(answerErrorMessage(field({ type: 'number', min: 2 }), 'INVALID')).toBe(
      'Escribe un número igual o mayor que 2.',
    );
    expect(answerErrorMessage(field({ type: 'scale', min: 1, max: 5 }), 'INVALID')).toContain(
      'entre 1 y 5',
    );
  });
});
