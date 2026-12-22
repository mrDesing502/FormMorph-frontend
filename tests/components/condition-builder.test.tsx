import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConditionBuilder } from '@/components/conditions';
import { fieldDefSchema, type Condition, type FieldDef } from '@/lib/form-schema';
import { installDomPolyfills } from './dom-polyfills';

installDomPolyfills();

const fields = [
  { fieldKey: 'nombre', label: 'Nombre', type: 'short_text' },
  { fieldKey: 'edad', label: 'Edad', type: 'number', min: 0, max: 120 },
  {
    fieldKey: 'color',
    label: 'Color',
    type: 'single_choice',
    options: ['Rojo', 'Azul'],
  },
].map((input) => fieldDefSchema.parse(input));

function setup(initial?: Condition, available: FieldDef[] = fields) {
  const onChange = vi.fn<(value: Condition | undefined) => void>();
  const onIncomplete = vi.fn<(incomplete: boolean) => void>();
  function Host() {
    const [value, setValue] = useState(initial);
    return (
      <>
        <button onClick={() => setValue({ fieldKey: 'nombre', op: 'eq', value: 'Ana' })}>
          Cambiar fuera
        </button>
        <ConditionBuilder
          legend="Mostrar si…"
          fields={available}
          value={value}
          onIncompleteChange={onIncomplete}
          onChange={(next) => {
            onChange(next);
            // Copia: como si volviera de un esquema.
            setValue(next && structuredClone(next));
          }}
        />
      </>
    );
  }
  render(<Host />);
  return { user: userEvent.setup(), onChange, onIncomplete };
}

type User = ReturnType<typeof userEvent.setup>;

async function pick(user: User, control: HTMLElement, option: string) {
  await user.click(control);
  await user.click(screen.getByRole('option', { name: option }));
}

const rule = (position: string) => within(screen.getByRole('group', { name: `Regla ${position}` }));
const addRule = () => screen.getByRole('button', { name: 'Añadir regla' });

describe('ConditionBuilder', () => {
  it('solo emite al completar la regla y enfoca la nueva', async () => {
    const { user, onChange, onIncomplete } = setup();
    await user.click(addRule());
    expect(rule('1').getByRole('combobox', { name: 'Pregunta' })).toHaveFocus();
    await pick(user, rule('1').getByRole('combobox', { name: 'Pregunta' }), 'Edad');
    expect(onChange).not.toHaveBeenCalled();
    expect(onIncomplete).toHaveBeenLastCalledWith(true);

    await pick(user, rule('1').getByRole('combobox', { name: 'Comparación' }), 'es mayor que');
    await user.type(rule('1').getByRole('textbox', { name: 'Valor' }), '18');
    expect(onChange).toHaveBeenLastCalledWith({
      fieldKey: 'edad',
      op: 'gt',
      value: 18,
    });
    expect(onIncomplete).toHaveBeenLastCalledWith(false);
    expect(rule('1').getByRole('textbox', { name: 'Valor' })).toHaveFocus();
  });

  it('con una segunda regla a medias conserva la condición anterior', async () => {
    const { user, onChange } = setup({
      fieldKey: 'nombre',
      op: 'eq',
      value: 'Eva',
    });
    await user.click(addRule());
    await user.click(screen.getByRole('radio', { name: 'Alguna' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText(/se conserva la condición anterior/)).toBeInTheDocument();

    await pick(user, rule('2').getByRole('combobox', { name: 'Pregunta' }), 'Color');
    await pick(user, rule('2').getByRole('combobox', { name: 'Valor' }), 'Azul');
    expect(onChange).toHaveBeenLastCalledWith({
      any: [
        { fieldKey: 'nombre', op: 'eq', value: 'Eva' },
        { fieldKey: 'color', op: 'eq', value: 'Azul' },
      ],
    });
  });

  it('quitar la última regla deja sin condición y devuelve el foco', async () => {
    const { user, onChange } = setup({ fieldKey: 'nombre', op: 'answered' });
    await user.click(screen.getByRole('button', { name: 'Quitar regla 1' }));
    expect(onChange).toHaveBeenLastCalledWith(undefined);
    expect(addRule()).toHaveFocus();
  });

  it('marca una opción que ya no existe y permite corregirla', async () => {
    const { user, onChange, onIncomplete } = setup({
      fieldKey: 'color',
      op: 'in',
      value: ['Rojo', 'Verde'],
    });
    expect(onIncomplete).toHaveBeenLastCalledWith(true);
    await user.click(screen.getByRole('checkbox', { name: 'Verde (ya no existe)' }));
    expect(onChange).toHaveBeenLastCalledWith({
      fieldKey: 'color',
      op: 'in',
      value: ['Rojo'],
    });
  });

  it('marca una pregunta que ya no está sin borrarla', () => {
    const { onChange } = setup({ fieldKey: 'borrada', op: 'answered' });
    expect(screen.getByText(/ya no está disponible/)).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('se actualiza cuando el valor cambia desde fuera', async () => {
    const { user } = setup();
    await user.click(addRule());
    await user.click(screen.getByRole('button', { name: 'Cambiar fuera' }));
    expect(rule('1').getByRole('textbox', { name: 'Valor' })).toHaveValue('Ana');
    expect(screen.queryByRole('group', { name: 'Regla 2' })).not.toBeInTheDocument();
  });

  it('explica el límite de niveles', () => {
    const leaf: Condition = { fieldKey: 'nombre', op: 'answered' };
    setup({ all: [{ all: [{ all: [{ all: [leaf] }] }] }] });
    expect(screen.getByText(/máximo es de 4 niveles/)).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Añadir grupo' });
    expect(buttons.filter((button) => button.matches(':disabled'))).toHaveLength(1);
  });

  it('explica por qué no hay nada que elegir', () => {
    setup(undefined, []);
    expect(screen.getByText(/No hay preguntas que puedas usar/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Añadir regla' })).not.toBeInTheDocument();
  });
});
