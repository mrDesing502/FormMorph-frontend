import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ErrorState } from '@/components/error-state';
import { Table } from '@/components/ui/table';

describe('estados y tabla', () => {
  it('el estado de error permite reintentar', async () => {
    const onClick = vi.fn();
    render(<ErrorState title="Sin conexión" action={{ onClick }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Sin conexión');
    await userEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('la tabla tiene nombre y su contenedor recibe foco', async () => {
    render(<Table caption="Formularios" />);
    expect(screen.getByRole('table', { name: 'Formularios' })).toBeInTheDocument();
    await userEvent.tab();
    expect(screen.getByRole('region', { name: 'Formularios' })).toHaveFocus();
  });
});
