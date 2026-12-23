import { render, screen } from '@testing-library/react';
import { createMemoryRouter } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { describe, expect, it, vi } from 'vitest';
import { RouteError } from '@/routes/route-error';

describe('error de ruta', () => {
  it('no muestra detalles técnicos', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const Broken = () => {
      throw new Error('detalle interno');
    };
    const router = createMemoryRouter([{ path: '/', Component: Broken, ErrorBoundary: RouteError }]);
    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos mostrar esta pantalla');
    expect(screen.queryByText(/detalle interno/)).not.toBeInTheDocument();
    vi.restoreAllMocks();
  });
});
