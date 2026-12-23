import { setupServer } from 'msw/node';

export const API = 'http://api.test/v1';
export const server = setupServer();

/** JWT sin firma válida: el cliente solo lo decodifica. */
export function fakeJwt(payload: Record<string, unknown>): string {
  const part = (value: unknown) =>
    btoa(JSON.stringify(value)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
  return `${part({ alg: 'HS256' })}.${part(payload)}.firma`;
}

export const orgToken = (sub = 'u1') =>
  fakeJwt({ sub, kind: 'org', orgId: 'o1', role: 'editor', iat: 1, exp: 4102444800 });
export const platformToken = () => fakeJwt({ sub: 'p1', kind: 'platform', iat: 1, exp: 4102444800 });
