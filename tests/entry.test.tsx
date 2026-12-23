import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { boot } from '@/boot';
import { publicSlug } from '@/lib/public-path';

describe('publicSlug', () => {
  it.each([
    ['/f/abc123', 'abc123'],
    ['/f/abc123/', 'abc123'],
    ['/f/a%20b', 'a b'],
    ['/f/%E0%A4%A', '%E0%A4%A'],
  ])('lee %s', (path, slug) => {
    expect(publicSlug(path)).toBe(slug);
  });

  it.each(['/', '/f', '/f/', '/f/a/b', '/app/formularios', '/fx/abc'])('%s es la app', (path) => {
    expect(publicSlug(path)).toBeNull();
  });
});

describe('boot', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  function container() {
    const element = document.createElement('div');
    document.body.append(element);
    return element;
  }

  it('carga solo la entrada que toca', async () => {
    const app = vi.fn(() => Promise.resolve(<p>panel</p>));
    const publicForm = vi.fn((slug: string) => Promise.resolve(<p>formulario {slug}</p>));
    await act(() => boot(container(), '/f/abc', { app, publicForm }));
    expect(screen.getByText('formulario abc')).toBeInTheDocument();
    expect(app).not.toHaveBeenCalled();
  });

  it('si no se puede descargar, ofrece recargar', async () => {
    const fail = () => Promise.reject(new Error('sin red'));
    await act(() => boot(container(), '/', { app: fail, publicForm: fail }));
    expect(screen.getByRole('button', { name: 'Recargar' })).toBeInTheDocument();
  });
});
