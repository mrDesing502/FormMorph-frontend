import { describe, expect, it } from 'vitest';
import { loginUrl, safeDestination } from '@/routes/destination';

describe('destino tras el login', () => {
  it.each([
    ['org', '/app'],
    ['org', '/app/formularios/1/editar?x=1#a'],
    ['platform', '/plataforma/organizaciones'],
  ] as const)('acepta %s %s', (scope, path) => expect(safeDestination(path, scope)).toBe(path));

  it.each([
    '//evil.com',
    '//evil.com/app',
    '/\\evil.com',
    '\\\\evil.com',
    '/app\\..\\x',
    '/\t/evil.com',
    'https://evil.com/app',
    'javascript:alert(1)',
    'app',
    '/application',
    '/app/../plataforma',
    '/app/%2e%2e/login',
    '/plataforma',
    '/login',
    null,
    undefined,
  ])('rechaza %j en organización', (value) => {
    expect(safeDestination(value, 'org')).toBeUndefined();
  });

  it('no cruza de ámbito ni vuelve al propio login', () => {
    expect(safeDestination('/app', 'platform')).toBeUndefined();
    expect(safeDestination('/plataforma/login', 'platform')).toBeUndefined();
  });

  it('arma la URL de login solo con destinos seguros', () => {
    expect(loginUrl('org', '/app/miembros')).toBe('/login?destino=%2Fapp%2Fmiembros');
    expect(loginUrl('platform', '//evil.com')).toBe('/plataforma/login');
  });
});
