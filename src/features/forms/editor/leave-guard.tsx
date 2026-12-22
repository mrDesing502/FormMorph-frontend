import { useEffect, useState } from 'react';
import { useBlocker, type Blocker } from 'react-router';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { sessions } from '@/lib/session';
import { registerUnsaved } from '@/lib/unsaved-changes';

/** Si guardar tarda más que esto, se pregunta. */
const PATIENCE_MS = 2000;

/** Al salir de la ruta guarda lo pendiente; si no puede, avisa antes de perderlo. */
export function LeaveGuard({
  isPending,
  flush,
}: {
  isPending: () => boolean;
  flush: () => Promise<boolean>;
}) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      currentLocation.pathname !== nextLocation.pathname &&
      // Sin sesión es un cierre: no se puede guardar ni quedarse.
      sessions.get('org').status !== 'none' &&
      isPending(),
  );

  useEffect(() => registerUnsaved(isPending), [isPending]);

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (isPending()) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isPending]);

  return blocker.state === 'blocked' ? <Blocked blocker={blocker} flush={flush} /> : null;
}

function Blocked({
  blocker,
  flush,
}: {
  blocker: Extract<Blocker, { state: 'blocked' }>;
  flush: () => Promise<boolean>;
}) {
  const [stuck, setStuck] = useState(false);
  // Una sola vez por intento de salida.
  const [{ proceed, reset }] = useState(() => blocker);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => setStuck(true), PATIENCE_MS);
    void flush().then((done) => {
      if (!active) return;
      if (done) proceed();
      else setStuck(true);
    });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [flush, proceed]);

  return (
    <Dialog open={stuck} onOpenChange={(open) => !open && reset()}>
      <DialogContent
        title="Tienes cambios sin guardar"
        description="Todavía no se pudieron guardar. Si sales ahora, los pierdes."
      >
        <DialogFooter>
          <Button variant="destructive" onClick={proceed}>
            Salir sin guardar
          </Button>
          <Button onClick={reset}>Seguir editando</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
