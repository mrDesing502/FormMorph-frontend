import type { QueryClient } from '@tanstack/react-query';
import { sessions } from '@/lib/session';

/** Quién está detrás de cada sesión. Renovar el token no lo cambia. */
function identity(): string {
  const org = sessions.get('org');
  const platform = sessions.get('platform');
  return JSON.stringify([
    org.status === 'none' ? null : [org.claims.sub, org.claims.orgId],
    platform.status === 'none' ? null : platform.claims.sub,
  ]);
}

/** Vacía la caché cuando cambia esa identidad. Devuelve cómo dejar de hacerlo. */
export function clearCacheOnSessionChange(client: QueryClient): () => void {
  let current = identity();
  return sessions.subscribe(() => {
    const next = identity();
    if (next === current) return;
    current = next;
    void client.cancelQueries();
    client.clear();
  });
}
