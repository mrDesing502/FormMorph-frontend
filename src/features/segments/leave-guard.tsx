import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { sessions } from '@/lib/session';
import { registerUnsaved } from '@/lib/unsaved-changes';
import { ConfirmDiscard } from './confirm-discard';

/** Pide confirmación antes de salir de la pantalla con un segmento a medias. */
export function LeaveGuard({ when }: { when: boolean }) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when &&
      sessions.get('org').status !== 'none' &&
      currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (!when) return;
    const unregister = registerUnsaved(() => true);
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => {
      unregister();
      window.removeEventListener('beforeunload', warn);
    };
  }, [when]);

  return (
    <ConfirmDiscard
      open={blocker.state === 'blocked'}
      description="Si sales ahora, se pierde el segmento que no has guardado."
      actionLabel="Salir sin guardar"
      onCancel={() => blocker.reset?.()}
      onConfirm={() => blocker.proceed?.()}
    />
  );
}
