import { useCallback, useEffect, useRef, useState } from 'react';
import { useKeepOpen } from '@/components/api-keys/use-keep-open';
import { CopyField } from '@/components/copy-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { submitErrorMessage } from '@/lib/form-errors';
import { approveOrg, createOwnerInvite, errorCode, isUnknownOutcome, type Org } from './api';

export type LinkFailure = 'stale' | 'gone' | 'owner' | 'unknown-approval';

function LinkView({
  org,
  url,
  triedToClose,
  onDone,
}: {
  org: Org;
  url: string;
  triedToClose: boolean;
  onDone: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.querySelector('input')?.focus(), []);

  return (
    <div ref={ref} className="flex min-w-0 flex-col gap-4">
      <CopyField
        label="Link para la persona propietaria"
        value={url}
        actionLabel="Copiar link"
        doneMessage="Link copiado."
        help="Dura 72 horas y sirve una sola vez. Al cerrar no podrás volver a verlo."
      />
      <p className="text-sm text-muted-foreground wrap-anywhere">
        No enviamos correos: compártelo tú con {org.contactName} ({org.contactEmail}).
      </p>
      {triedToClose && (
        <Alert tone="error">
          Todavía no cierres: copia el link y luego pulsa «Ya lo copié». No podrás verlo de nuevo.
        </Alert>
      )}
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Ya lo copié
        </Button>
      </DialogFooter>
    </div>
  );
}

/**
 * Aprueba o crea otro link. Va a nivel de página para sobrevivir a que la organización cambie
 * de estado o salga del filtro. El link vive solo en este estado y se borra al desmontar.
 */
export function OwnerLinkDialog({
  kind,
  org,
  onCreated,
  onFailed,
  onClose,
  onCloseFocus,
}: {
  kind: 'approve' | 'invite';
  org: Org;
  onCreated: () => void;
  onFailed: (failure: LinkFailure) => void;
  onClose: () => void;
  onCloseFocus: (event: Event) => void;
}) {
  const [url, setUrl] = useState<string>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const [triedToClose, setTriedToClose] = useState(false);
  // Cerrar a media petición perdería el link.
  const locked = pending || url !== undefined;
  const approving = kind === 'approve';

  const warn = useCallback(() => setTriedToClose(true), []);
  useKeepOpen(locked, 'platform', warn);

  function keep(event: Event) {
    if (!locked) return;
    event.preventDefault();
    warn();
  }

  async function submit() {
    if (pending) return;
    setPending(true);
    setError(undefined);
    setTriedToClose(false);
    try {
      const { ownerInviteUrl } = await (approving ? approveOrg : createOwnerInvite)(org.id);
      setUrl(ownerInviteUrl);
      setTriedToClose(false);
      onCreated();
    } catch (cause) {
      const code = errorCode(cause);
      if (code === 'INVALID_ORG_STATUS') return onFailed('stale');
      if (code === 'NOT_FOUND') return onFailed('gone');
      if (code === 'OWNER_ALREADY_EXISTS') return onFailed('owner');
      if (!isUnknownOutcome(cause)) setError(submitErrorMessage(cause));
      else if (approving) return onFailed('unknown-approval');
      else {
        setError(
          'No sabemos si se creó el link, y el anterior pudo quedar anulado. Crea otro: el nuevo reemplaza a los anteriores.',
        );
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && (locked ? warn() : onClose())}>
      <DialogContent
        title={url ? 'Copia el link ahora' : approving ? '¿Aprobar organización?' : '¿Crear link nuevo?'}
        description={
          url ? (
            'Es la única vez que lo verás.'
          ) : (
            <span className="wrap-anywhere">
              {approving
                ? `${org.orgName} quedará activa y recibirás el link para su persona propietaria.`
                : `El link anterior de ${org.orgName} dejará de funcionar.`}
            </span>
          )
        }
        onEscapeKeyDown={keep}
        // Un toque fuera (o en un aviso) no cierra.
        onInteractOutside={(event) => {
          event.preventDefault();
          if (locked) warn();
        }}
        onCloseAutoFocus={onCloseFocus}
      >
        {url ? (
          <LinkView org={org} url={url} triedToClose={triedToClose} onDone={onClose} />
        ) : (
          <>
            {error && <Alert tone="error">{error}</Alert>}
            <DialogFooter>
              <Button variant="secondary" disabled={pending} onClick={onClose}>
                Cancelar
              </Button>
              <Button loading={pending} onClick={() => void submit()}>
                {approving ? 'Aprobar organización' : 'Crear link'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
