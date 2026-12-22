import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import type { SessionScope } from '@/api/endpoints';
import { GENERIC_MESSAGE } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { sessions } from '@/lib/session';
import { OrgLoginForm } from './org-login-form';
import { PlatformLoginForm } from './platform-login-form';

const MISMATCH_MESSAGE =
  'Esa cuenta es distinta de la que tenía la sesión abierta. Entra con la misma o cierra sesión.';

interface Identity {
  sub: string;
  orgId?: string;
}

/** Reingreso sobre la pantalla, que sigue montada con todo lo escrito. */
export function ReauthDialog({
  scope,
  claims,
  open,
  onDismiss,
}: {
  scope: SessionScope;
  claims: Identity;
  open: boolean;
  onDismiss: () => void;
}) {
  const queryClient = useQueryClient();
  const previousFocus = useRef<Element | null>(null);

  function accept(token: string): string | undefined {
    const next: Identity | undefined = sessions.peek(scope, token);
    if (!next) return GENERIC_MESSAGE;
    // Antes de guardar nada: cambiar de identidad vacía la caché y remonta las pantallas.
    if (next.sub !== claims.sub || next.orgId !== claims.orgId) return MISMATCH_MESSAGE;
    sessions.start(scope, token);
    // Solo lo que falló por el vencimiento. Las mutaciones no se repiten.
    void queryClient.refetchQueries({
      type: 'active',
      predicate: ({ state }) => state.status === 'error' || state.isInvalidated,
    });
    return undefined;
  }

  function restoreFocus(event: Event) {
    event.preventDefault();
    const previous = previousFocus.current;
    if (previous instanceof HTMLElement && previous !== document.body && previous.isConnected) {
      previous.focus({ preventScroll: true });
      if (document.activeElement === previous) return;
    }
    document.getElementById('contenido')?.focus({ preventScroll: true });
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onDismiss()}>
      <DialogContent
        title="Tu sesión venció"
        description="Entra otra vez: lo que tenías en pantalla sigue ahí."
        onOpenAutoFocus={() => {
          previousFocus.current = document.activeElement;
        }}
        onCloseAutoFocus={restoreFocus}
        // Un toque fuera (o en un aviso) no debe borrar lo que se está escribiendo.
        onInteractOutside={(event) => event.preventDefault()}
      >
        {scope === 'org' ? (
          <OrgLoginForm onToken={accept} orgId={claims.orgId} />
        ) : (
          <PlatformLoginForm onToken={accept} />
        )}
        <Button
          variant="ghost"
          size="sm"
          className="self-center text-muted-foreground"
          onClick={() => sessions.clear(scope)}
        >
          Cerrar sesión
        </Button>
      </DialogContent>
    </Dialog>
  );
}
