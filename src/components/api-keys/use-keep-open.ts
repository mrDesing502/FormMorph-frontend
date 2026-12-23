import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import type { SessionScope } from '@/api/endpoints';
import { sessions } from '@/lib/session';

/** Mientras `when`, no deja salir de la pantalla (atrás, recargar) sin querer. */
export function useKeepOpen(when: boolean, scope: SessionScope, onAttempt: () => void) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when &&
      // Si la sesión ya se cerró, hay que dejar ir a la entrada.
      sessions.get(scope).status !== 'none' &&
      // También la búsqueda: cambiar un filtro puede desmontar la pantalla.
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    blocker.reset();
    onAttempt();
  }, [blocker, onAttempt]);

  useEffect(() => {
    if (!when) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [when]);
}
