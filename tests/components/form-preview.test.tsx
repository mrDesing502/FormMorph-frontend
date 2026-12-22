import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { FormPreview } from '@/components/form-preview';
import { draftSchema, fieldDefSchema, type Draft } from '@/lib/form-schema';

const draft = (): Draft =>
  draftSchema.parse({
    fields: [
      { fieldKey: 'resuelto', type: 'yes_no', label: 'Resuelto', required: true },
      {
        fieldKey: 'motivo',
        type: 'short_text',
        label: 'Motivo',
        required: true,
        visibleIf: { fieldKey: 'resuelto', op: 'eq', value: false },
      },
      {
        fieldKey: 'correo',
        type: 'email',
        label: 'Correo',
        requiredIf: { fieldKey: 'resuelto', op: 'eq', value: false },
      },
    ],
    settings: { consentText: 'Acepto el uso de mis datos.' },
  });

function setup(value: Draft = draft()) {
  const view = render(<FormPreview title="Encuesta" {...value} />);
  const update = (next: Draft) => view.rerender(<FormPreview title="Encuesta" {...next} />);
  return { user: userEvent.setup(), update };
}

const submit = () => screen.getByRole('button', { name: 'Probar envío' });
const radio = (name: string) => screen.getByRole('radio', { name });
const motivo = () => screen.queryByRole('textbox', { name: /Motivo/ });

describe('FormPreview', () => {
  it('aplica la lógica en vivo y refleja requiredIf', async () => {
    const { user } = setup();
    expect(motivo()).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Correo' })).toBeInTheDocument();
    await user.click(radio('No'));
    expect(motivo()).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Correo (obligatoria)' })).toBeInTheDocument();
  });

  it('muestra los errores y lleva el foco al primero', async () => {
    const { user } = setup();
    await user.click(submit());
    expect(screen.getByText('Elige sí o no.')).toBeInTheDocument();
    expect(radio('Sí')).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Revisa 1 respuesta.');
  });

  it('confirma sin enviar e ignora lo que quedó oculto', async () => {
    const { user } = setup();
    await user.click(radio('No'));
    await user.type(screen.getByRole('textbox', { name: /Correo/ }), 'mal');
    await user.click(submit());
    expect(motivo()).toHaveFocus();

    await user.clear(screen.getByRole('textbox', { name: /Correo/ }));
    await user.click(radio('Sí'));
    await user.click(submit());
    expect(screen.getByText('Las respuestas serían válidas')).toBeInTheDocument();
    expect(screen.getByText(/no se envió ni se guardó nada/)).toBeInTheDocument();
  });

  it('reinicia las respuestas', async () => {
    const { user } = setup();
    await user.click(radio('No'));
    await user.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(radio('No')).not.toBeChecked();
    expect(motivo()).not.toBeInTheDocument();
  });

  it('muestra el consentimiento sin marcar y cambia de tamaño', async () => {
    const { user } = setup();
    const consent = screen.getByRole('checkbox', { name: 'Acepto' });
    expect(consent).not.toBeChecked();
    expect(consent).toBeDisabled();
    const desktop = screen.getByRole('button', { name: 'Escritorio' });
    await user.click(desktop);
    expect(desktop).toHaveAttribute('aria-pressed', 'true');
  });

  it('sin preguntas muestra el estado vacío', () => {
    setup(draftSchema.parse({ fields: [] }));
    expect(screen.getByText('Aún no hay preguntas')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Probar envío' })).not.toBeInTheDocument();
  });

  it('aguanta cambios en vivo: tipo cambiado y campo borrado', async () => {
    const { user, update } = setup();
    await user.click(radio('No'));
    await user.type(screen.getByRole('textbox', { name: /Motivo/ }), 'tarde');

    const { fields, settings } = draft();
    const retyped = fieldDefSchema.parse({
      fieldKey: 'motivo',
      type: 'multi_choice',
      label: 'Motivo',
      options: ['A'],
    });
    update({ settings, fields: [...fields.slice(0, 1), retyped] });
    expect(screen.getByRole('checkbox', { name: 'A' })).not.toBeChecked();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();

    update({ settings, fields: [retyped] });
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
  });
});
