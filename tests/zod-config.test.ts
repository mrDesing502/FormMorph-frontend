import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('Zod valida objetos sin usar `Function`, que la CSP bloquea', async () => {
  const evaluate = vi.fn();
  vi.stubGlobal('Function', evaluate);
  await import('@/config/zod');
  const { z } = await import('zod');

  expect(z.object({ a: z.string() }).parse({ a: 'x' })).toEqual({ a: 'x' });
  expect(evaluate).not.toHaveBeenCalled();
});
