import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '@/components/ui/button';

describe('Button', () => {
  it('en carga se anuncia ocupado, conserva el foco y no dispara onClick', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Guardar
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Guardar' });

    await user.tab();
    await user.keyboard('{Enter} ');
    await user.click(button);

    expect(button).toHaveFocus();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(onClick).not.toHaveBeenCalled();
  });

  it('en carga no envía el formulario, ni con Enter desde un campo', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event) => event.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Nombre" />
        <Button type="submit" loading>
          Enviar
        </Button>
      </form>,
    );

    await user.type(screen.getByRole('textbox'), 'Ana{Enter}');
    await user.click(screen.getByRole('button'));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('deshabilitado no responde', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Guardar
      </Button>,
    );
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('el botón de solo icono exige nombre accesible por tipos', () => {
    // @ts-expect-error falta aria-label
    const invalid = <Button size="icon">x</Button>;
    expect(invalid).toBeDefined();
  });
});
