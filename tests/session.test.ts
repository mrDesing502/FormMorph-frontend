import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sessions } from '@/lib/session';
import { fakeJwt, orgToken, platformToken } from './api/helpers';

beforeEach(() => {
  sessions.clear('org');
  sessions.clear('platform');
  sessionStorage.clear();
});

describe('sesiones', () => {
  it('guarda solo el token y decodifica los datos', () => {
    const token = orgToken();
    expect(sessions.start('org', token)).toBe(true);
    expect(Object.values({ ...sessionStorage })).toEqual([token]);
    expect(sessions.get('org')).toEqual({
      status: 'active',
      claims: { kind: 'org', sub: 'u1', orgId: 'o1', role: 'editor', exp: 4102444800 },
    });
    expect(sessions.get('platform')).toEqual({ status: 'none' });
  });

  it('las dos sesiones son independientes', () => {
    sessions.start('org', orgToken());
    sessions.start('platform', platformToken());
    sessions.clear('org');
    expect(sessions.get('org').status).toBe('none');
    expect(sessions.get('platform').status).toBe('active');
    expect(sessions.getToken('org')).toBeUndefined();
  });

  it.each([
    ['texto suelto', 'no-es-un-jwt'],
    ['base64 roto', 'a.%%%.c'],
    ['sin exp', fakeJwt({ sub: 'u1', kind: 'org', orgId: 'o1', role: 'owner' })],
    ['rol inventado', fakeJwt({ sub: 'u1', kind: 'org', orgId: 'o1', role: 'root', exp: 1 })],
    ['de otro ámbito', platformToken()],
  ])('token malformado (%s) equivale a sin sesión', (_name, token) => {
    expect(sessions.start('org', token)).toBe(false);
    expect(sessions.get('org').status).toBe('none');
    sessionStorage.setItem('formmorph.session.org', token);
    expect(sessions.get('org').status).toBe('none');
    expect(sessions.getToken('org')).toBeUndefined();
  });

  it('avisa por suscripción y devuelve la misma referencia si nada cambia', () => {
    const listener = vi.fn();
    const unsubscribe = sessions.subscribe(listener);
    sessions.start('org', orgToken());
    const first = sessions.get('org');
    expect(sessions.get('org')).toBe(first);

    sessions.expire('org', orgToken());
    expect(sessions.get('org')).toMatchObject({ status: 'expired', claims: { orgId: 'o1' } });
    expect(sessions.get('org')).toBe(sessions.get('org'));
    expect(listener).toHaveBeenCalledTimes(2);

    sessions.start('org', orgToken('u2'));
    expect(sessions.get('org').status).toBe('active');
    unsubscribe();
    sessions.clear('org');
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('el 401 de un token anterior no vence la sesión nueva', () => {
    sessions.start('org', orgToken('u2'));
    sessions.expire('org', orgToken('u1'));
    expect(sessions.get('org').status).toBe('active');
  });

  it('con el almacenamiento bloqueado, la sesión vive en memoria', () => {
    const blocked = () => {
      throw new DOMException('bloqueado', 'SecurityError');
    };
    const spies = (['getItem', 'setItem', 'removeItem'] as const).map((method) =>
      vi.spyOn(Storage.prototype, method).mockImplementation(blocked),
    );
    try {
      expect(sessions.get('org').status).toBe('none');
      expect(sessions.start('org', orgToken())).toBe(true);
      expect(sessions.getToken('org')).toBe(orgToken());
      sessions.clear('org');
      expect(sessions.get('org').status).toBe('none');
    } finally {
      spies.forEach((spy) => spy.mockRestore());
    }
  });
});
