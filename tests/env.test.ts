import { describe, expect, it } from 'vitest';
import { env, parseEnv } from '@/config/env';

describe('variables de entorno', () => {
  it('usa el valor fijo de las pruebas', () => {
    expect(env.VITE_API_URL).toBe('http://api.test');
  });

  it('quita la barra final', () => {
    expect(parseEnv({ VITE_API_URL: 'https://api.test/' }).VITE_API_URL).toBe('https://api.test');
  });

  it('falla con un mensaje claro si falta o no es http(s)', () => {
    expect(() => parseEnv({})).toThrow(/VITE_API_URL/);
    expect(() => parseEnv({ VITE_API_URL: 'ftp://api.test' })).toThrow(/VITE_API_URL/);
  });
});
