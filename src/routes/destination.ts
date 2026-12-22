import type { SessionScope } from '@/api/endpoints';

export const LOGIN_PATH: Record<SessionScope, string> = {
  org: '/login',
  platform: '/plataforma/login',
};

export const HOME_PATH: Record<SessionScope, string> = { org: '/app', platform: '/plataforma' };

export const DESTINATION_PARAM = 'destino';

/**
 * Devuelve el destino solo si es una ruta interna del mismo ámbito; si no, `undefined`.
 * La pantalla de login (fase 2) debe usarla antes de navegar a `?destino=`.
 */
export function safeDestination(value: unknown, scope: SessionScope): string | undefined {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return;
  // El navegador borra tabuladores y saltos de línea, y trata `\` como `/`.
  if (/[\\\p{Cc}]/u.test(value)) return;

  const base = 'http://interno.invalid';
  const url = new URL(value, base);
  const home = HOME_PATH[scope];
  const inScope = url.pathname === home || url.pathname.startsWith(`${home}/`);
  if (url.origin !== base || !inScope || url.pathname === LOGIN_PATH[scope]) return;
  return `${url.pathname}${url.search}${url.hash}`;
}

export function loginUrl(scope: SessionScope, destination?: string): string {
  const safe = safeDestination(destination, scope);
  return safe
    ? `${LOGIN_PATH[scope]}?${new URLSearchParams({ [DESTINATION_PARAM]: safe })}`
    : LOGIN_PATH[scope];
}
