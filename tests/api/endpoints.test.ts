import { describe, expect, it } from 'vitest';
import { endpoints } from '@/api/endpoints';

const list = Object.values(endpoints);

describe('registro de endpoints', () => {
  it('son 50, sin duplicados', () => {
    expect(list).toHaveLength(50);
    const keys = list.map(({ method, path }) => `${method} ${path.replace(/:\w+/g, ':p')}`);
    expect(new Set(keys).size).toBe(50);
  });

  it('el reparto por fase coincide con «Cobertura»', () => {
    const counts: Record<string, number> = {};
    for (const { phase } of list) counts[phase] = (counts[phase] ?? 0) + 1;
    expect(counts).toEqual({ F2: 5, F3: 11, F4: 2, F5: 8, F6: 9, F7: 15 });
  });
});


const screens = Object.values(
  import.meta.glob<string>(
    [
      '../../src/features/**/*.{ts,tsx}',
      '../../src/routes/**/*.{ts,tsx}',
      '../../src/api/**/*.ts',
      // El registro no cuenta como uso.
      '!../../src/api/endpoints.ts',
    ],
    { query: '?raw', import: 'default', eager: true },
  ),
).join('\n');

const isUsed = (name: string) => new RegExp(`\\bendpoints\\.${name}\\b`).test(screens);

describe('uso de endpoints', () => {
  it('todo endpoint se usa en alguna pantalla, siempre como `endpoints.<nombre>`', () => {
    expect(Object.keys(endpoints).filter((name) => !isUsed(name))).toEqual([]);
  });
});
