import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ErrorSummary } from '@/components/error-summary';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { SelectField } from '@/components/ui/select-field';
import { PasswordField, TextField } from '@/components/ui/text-field';
import { installDomPolyfills } from './dom-polyfills';

beforeAll(installDomPolyfills);

describe('campos', () => {
  it('conecta etiqueta, ayuda y error con el control', () => {
    render(<TextField label="Correo" help="El del trabajo." error="Falta el correo." />);
    const input = screen.getByRole('textbox', { name: 'Correo' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Falta el correo. El del trabajo.');
  });

  it('sin error no marca el control como inválido', () => {
    render(<TextField label="Correo" />);
    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
  });

  it('muestra y oculta la contraseña con teclado', async () => {
    const user = userEvent.setup();
    render(<PasswordField label="Contraseña" />);
    const input = screen.getByLabelText('Contraseña');

    await user.tab();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(input).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Ocultar contraseña' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('la casilla empieza sin marcar y cambia con la barra espaciadora', async () => {
    const user = userEvent.setup();
    render(<CheckboxField label="Acepto" />);
    const box = screen.getByRole('checkbox', { name: 'Acepto' });
    expect(box).not.toBeChecked();
    await user.tab();
    await user.keyboard(' ');
    expect(box).toBeChecked();
  });

  it('funciona con register de react-hook-form', async () => {
    const user = userEvent.setup();
    const onValid = vi.fn();
    function Form() {
      const { register, handleSubmit } = useForm({ defaultValues: { name: '', ok: false } });
      return (
        <form onSubmit={(event) => void handleSubmit(onValid)(event)}>
          <TextField label="Nombre" {...register('name')} />
          <CheckboxField label="Acepto" {...register('ok')} />
          <button type="submit">Enviar</button>
        </form>
      );
    }
    render(<Form />);
    await user.type(screen.getByRole('textbox'), 'Ana');
    await user.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(onValid).toHaveBeenCalledWith({ name: 'Ana', ok: true }, expect.anything());
  });

  it('el resumen toma el foco y cada enlace lleva a su campo', async () => {
    const user = userEvent.setup();
    render(
      <>
        <ErrorSummary submitCount={1} errors={[{ fieldId: 'correo', message: 'Falta el correo.' }]} />
        <TextField id="correo" label="Correo" error="Falta el correo." />
      </>,
    );
    expect(screen.getByRole('alert')).toHaveFocus();
    await user.tab();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('textbox')).toHaveFocus();
  });

  it('el resumen toma el foco en cada envío fallido, nunca mientras se escribe', async () => {
    const user = userEvent.setup();
    function Form() {
      const { register, handleSubmit, formState } = useForm({
        shouldFocusError: false,
        defaultValues: { name: '' },
      });
      const message = formState.errors.name?.message;
      return (
        <form noValidate onSubmit={(event) => void handleSubmit(() => undefined)(event)}>
          <ErrorSummary
            submitCount={formState.submitCount}
            errors={message ? [{ fieldId: 'name', message }] : []}
          />
          <TextField
            id="name"
            label="Nombre"
            error={message}
            {...register('name', { required: 'Escribe tu nombre.' })}
          />
          <button type="submit">Enviar</button>
        </form>
      );
    }
    render(<Form />);
    const submit = screen.getByRole('button', { name: 'Enviar' });
    const input = screen.getByRole('textbox');

    await user.click(submit);
    expect(await screen.findByRole('alert')).toHaveFocus();
    await user.click(submit);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus());

    await user.type(input, 'A');
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await user.clear(input);
    await screen.findByRole('alert');
    expect(input).toHaveFocus();
  });

  it('el selector se abre, elige con teclado y devuelve el foco', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <SelectField
        label="Industria"
        onValueChange={onValueChange}
        options={[
          { value: 'clinic', label: 'Clínica' },
          { value: 'agency', label: 'Agencia' },
        ]}
      />,
    );
    const trigger = screen.getByRole('combobox', { name: 'Industria' });

    await user.tab();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{ArrowDown}{Enter}');

    expect(onValueChange).toHaveBeenCalledWith('agency');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(trigger).toHaveTextContent('Agencia');
    expect(trigger).toHaveFocus();
  });

  it('el selector en carga queda ocupado y deshabilitado', () => {
    render(<SelectField label="Industria" options={[]} loading />);
    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-busy', 'true');
  });
});
