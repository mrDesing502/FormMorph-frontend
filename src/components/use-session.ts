import { useSyncExternalStore } from 'react';
import type { SessionScope } from '@/api/endpoints';
import { sessions, type Session } from '@/lib/session';

export function useSession<S extends SessionScope>(scope: S): Session<S> {
  return useSyncExternalStore(sessions.subscribe, () => sessions.get(scope));
}
