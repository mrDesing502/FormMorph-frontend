import { act, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { boot } from '@/boot';

const NOT_FOUND = { error: { code: 'NOT_FOUND', message: 'no existe' } };

describe('boot en /f/:slug', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it('pide el formulario una sola vez, aunque falle', async () => {
    const fetch = vi.fn(() =>
      Promise.resolve(new Response(JSON.stringify(NOT_FOUND), { status: 404 })),
    );
    vi.stubGlobal('fetch', fetch);
    const container = document.createElement('div');
    document.body.append(container);

    await act(() => boot(container, '/f/abc'));

    expect(
      await screen.findByRole('heading', { name: 'No encontramos este formulario' }),
    ).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
