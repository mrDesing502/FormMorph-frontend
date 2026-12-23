import { useEffect } from 'react';
import { useBlocker } from 'react-router';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import type { SessionScope } from '@/api/endpoints';
import { sessions } from '@/lib/session';
import { registerUnsaved } from '@/lib/unsaved-changes';

/** Pide confirmación antes de salir con cambios sin guardar. */
export function LeaveGuard({
  when,
  scope = 'org',
  description = 'Si sales ahora, se pierde lo que escribiste en los ajustes.',
}: {
  when: boolean;
  /** Sesión de la pantalla. */
  scope?: SessionScope;
  description?: string;
}) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when &&
      // Sin sesión no hay nada que se pueda guardar: no se retiene a nadie.
      sessions.get(scope).status !== 'none' &&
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
    <Dialog open={blocker.state === 'blocked'} onOpenChange={(open) => !open && blocker.reset?.()}>
      <DialogContent
        title="Tienes cambios sin guardar"
        description={description}
      >
        <DialogFooter>
          <Button variant="secondary" onClick={() => blocker.reset?.()}>
            Seguir editando
          </Button>
          <Button variant="destructive" onClick={() => blocker.proceed?.()}>
            Salir sin guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
