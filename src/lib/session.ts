/**
 * Dos sesiones independientes. En `sessionStorage` va solo el token; los datos se leen del JWT
 * sin verificarlo, únicamente para mostrar u ocultar: quien autoriza es el backend.
 */
import { z } from 'zod';
import type { SessionScope } from '@/api/endpoints';

const base = { sub: z.string().min(1), exp: z.number() };
const claimsSchemas = {
  org: z.object({
    ...base,
    kind: z.literal('org'),
    orgId: z.string().min(1),
    role: z.enum(['owner', 'editor', 'viewer']),
  }),
  platform: z.object({ ...base, kind: z.literal('platform') }),
};

type Claims = { [S in SessionScope]: z.infer<(typeof claimsSchemas)[S]> };
export type Role = Claims['org']['role'];

export type Session<S extends SessionScope = SessionScope> =
  | { status: 'none' }
  | { status: 'active' | 'expired'; claims: Claims[S] };

const NONE = { status: 'none' } as const;
const storageKey = (scope: SessionScope) => `formmorph.session.${scope}`;

function decode<S extends SessionScope>(scope: S, token: string): Claims[S] | undefined {
  try {
    const payload = token.split('.')[1] ?? '';
    const json = atob(payload.replaceAll('-', '+').replaceAll('_', '/'));
    const result = claimsSchemas[scope].safeParse(JSON.parse(json));
    return result.success ? (result.data as Claims[S]) : undefined;
  } catch {
    return undefined;
  }
}

const listeners = new Set<() => void>();
const revokedListeners = new Set<() => void>();
const expiredTokens = new Map<SessionScope, string>();
// `useSyncExternalStore` exige la misma referencia mientras nada cambie.
const snapshots = new Map<SessionScope, { key: string; value: Session }>();

const notify = () => listeners.forEach((listener) => listener());

// Respaldo si el navegador bloquea o llena `sessionStorage`: la sesión dura hasta recargar.
const memory = new Map<SessionScope, string>();

function read(scope: SessionScope): string | undefined {
  try {
    return memory.get(scope) ?? sessionStorage.getItem(storageKey(scope)) ?? undefined;
  } catch {
    return undefined;
  }
}

function write(scope: SessionScope, token: string): void {
  try {
    sessionStorage.setItem(storageKey(scope), token);
    memory.delete(scope);
  } catch {
    memory.set(scope, token);
  }
}

function remove(scope: SessionScope): void {
  memory.delete(scope);
  try {
    sessionStorage.removeItem(storageKey(scope));
  } catch {
    // Almacenamiento bloqueado: no había nada guardado en él.
  }
}

function get<S extends SessionScope>(scope: S): Session<S> {
  const token = read(scope);
  if (!token) return NONE;
  const expired = expiredTokens.get(scope) === token;
  const key = `${expired}:${token}`;
  let snapshot = snapshots.get(scope);
  if (snapshot?.key !== key) {
    const claims = decode(scope, token);
    const value: Session<S> = claims ? { status: expired ? 'expired' : 'active', claims } : NONE;
    snapshot = { key, value };
    snapshots.set(scope, snapshot);
  }
  return snapshot.value as Session<S>;
}

export const sessions = {
  get,

  /** Los datos de un token sin guardarlo, para comprobar de quién es. */
  peek<S extends SessionScope>(scope: S, token: string): Claims[S] | undefined {
    return decode(scope, token);
  },

  getToken(scope: SessionScope): string | undefined {
    return get(scope).status === 'none' ? undefined : read(scope);
  },

  /** Devuelve `false`, sin guardar nada, si el token no es de ese ámbito. */
  start(scope: SessionScope, token: string): boolean {
    if (!decode(scope, token)) return false;
    write(scope, token);
    expiredTokens.delete(scope);
    snapshots.delete(scope);
    notify();
    return true;
  },

  /** Se ignora si el token ya no es el actual (un 401 que llega tarde). */
  expire(scope: SessionScope, token: string): void {
    if (read(scope) !== token || expiredTokens.get(scope) === token) return;
    expiredTokens.set(scope, token);
    notify();
  },

  clear(scope: SessionScope): void {
    if (read(scope) === undefined) return;
    remove(scope);
    expiredTokens.delete(scope);
    snapshots.delete(scope);
    notify();
  },

  /**
   * La persona ya no pertenece a la organización: reingresar no sirve. Cierra la sesión y avisa,
   * salvo que el token enviado ya no sea el actual.
   */
  revoke(token: string): void {
    if (read('org') !== token) return;
    sessions.clear('org');
    revokedListeners.forEach((listener) => listener());
  },

  onRevoke(listener: () => void): () => void {
    revokedListeners.add(listener);
    return () => {
      revokedListeners.delete(listener);
    };
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};
