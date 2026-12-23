import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ResponseFilters, useResponseFilters } from '@/components/filters';
import { installDomPolyfills } from './dom-polyfills';

installDomPolyfills();

function Screen() {
  const { query, setDesde, setHasta } = useResponseFilters();
  return (
    <>
      <ResponseFilters versions={[2, 1]} defaultVersionLabel="Todas">
        <span>extra</span>
      </ResponseFilters>
      <button
        type="button"
        onClick={() => {
          setDesde('2026-04-01');
          setHasta('2026-04-30');
        }}
      >
        Abril
      </button>
      <output>{JSON.stringify(query)}</output>
    </>
  );
}

function open(search: string) {
  const router = createMemoryRouter([{ path: '/', element: <Screen /> }], {
    initialEntries: [`/${search}`],
  });
  render(<RouterProvider router={router} />);
  const query = () => JSON.parse(screen.getByRole('status').textContent) as unknown;
  const params = () => Object.fromEntries(new URLSearchParams(router.state.location.search));
  return { router, query, params };
}

describe('filtros en la URL', () => {
  it('lee los params y los convierte para la API', () => {
    const { query } = open('?version=2&desde=2026-01-01&hasta=2026-01-31');
    expect(query()).toEqual({
      version: 2,
      from: '2026-01-01T06:00:00.000Z',
      to: '2026-02-01T05:59:59.999Z',
    });
    expect(screen.getByRole('combobox', { name: 'Versión' })).toHaveTextContent('Versión 2');
    expect(screen.getByText('extra')).toBeInTheDocument();
  });

  it('ignora valores inválidos', () => {
    const { query } = open('?version=0x2&desde=2026-02-30&hasta=ayer');
    expect(query()).toEqual({});
    expect(screen.queryByRole('button', { name: 'Quitar filtros' })).not.toBeInTheDocument();
  });

  it('con desde mayor que hasta avisa y no envía el rango', () => {
    const { query } = open('?desde=2026-02-01&hasta=2026-01-01&version=1');
    expect(query()).toEqual({ version: 1 });
    expect(screen.getByLabelText('Hasta')).toHaveAccessibleDescription(/no puede ser anterior/);
  });

  it('escribe sin perder otros params y sin sumar historial', async () => {
    const { router, params } = open('?segmento=s1');
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-03-05' } });
    expect(params()).toEqual({ segmento: 's1', desde: '2026-03-05' });
    expect(router.state.historyAction).toBe('REPLACE');

    const user = userEvent.setup();
    await user.click(screen.getByRole('combobox', { name: 'Versión' }));
    await user.click(screen.getByRole('option', { name: 'Versión 1' }));
    expect(params()).toEqual({ segmento: 's1', desde: '2026-03-05', version: '1' });

    await user.click(screen.getByRole('button', { name: 'Quitar filtros' }));
    expect(params()).toEqual({ segmento: 's1' });
  });

  const value = (label: string) => screen.getByLabelText<HTMLInputElement>(label).value;
  const type = (label: string, next: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value: next } });

  it('no pasa a la URL un año a medio escribir', () => {
    const { params } = open('?desde=2026-01-05');
    for (const partial of ['0002-12-10', '0020-12-10', '0202-12-10']) {
      type('Desde', partial);
      expect(value('Desde')).toBe(partial);
      expect(params()).toEqual({ desde: '2026-01-05' });
    }
    type('Desde', '2025-12-10');
    expect(params()).toEqual({ desde: '2025-12-10' });
  });

  it('al salir del campo avisa de una fecha que no se aplicó', () => {
    open('');
    const input = screen.getByLabelText('Desde');
    fireEvent.change(input, { target: { value: '0002-12-10' } });
    expect(screen.queryByText(/fecha completa/)).not.toBeInTheDocument();
    fireEvent.blur(input);
    expect(screen.getByText(/fecha completa/)).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '2026-12-10' } });
    expect(screen.queryByText(/fecha completa/)).not.toBeInTheDocument();
  });

  it('ignora en la URL los años fuera de 2000 a 2100', () => {
    const { query } = open('?desde=0002-12-10&hasta=2101-01-01');
    expect(query()).toEqual({});
    expect(value('Desde')).toBe('');
    expect(value('Hasta')).toBe('');
  });

  it('sigue los cambios externos de la URL', async () => {
    const { router } = open('?desde=2026-01-05');
    await act(() => router.navigate('/?desde=2026-02-01&hasta=2026-02-02'));
    expect([value('Desde'), value('Hasta')]).toEqual(['2026-02-01', '2026-02-02']);
    await act(() => router.navigate('/'));
    expect([value('Desde'), value('Hasta')]).toEqual(['', '']);
  });

  it('«Quitar filtros» limpia también una fecha a medias', async () => {
    open('?hasta=2026-01-05');
    type('Desde', '0002-12-10');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Quitar filtros' }));
    expect([value('Desde'), value('Hasta')]).toEqual(['', '']);
  });

  it('dos cambios antes de renderizar no se pisan', () => {
    const { params } = open('?segmento=s1');
    fireEvent.click(screen.getByRole('button', { name: 'Abril' }));
    expect(params()).toEqual({ segmento: 's1', desde: '2026-04-01', hasta: '2026-04-30' });
  });
});
