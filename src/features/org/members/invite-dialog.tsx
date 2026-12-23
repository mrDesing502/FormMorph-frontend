import { UserPlus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { errorMessage } from '@/api/errors';
import { CopyField } from '@/components/copy-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { SelectField } from '@/components/ui/select-field';
import { formatDateTime } from '@/lib/dates';
import { createInvite, type Invite, type InviteRole } from './api';
import { ROLES } from './roles';

const OPTIONS = (['viewer', 'editor'] as const).map((value) => ({
  value,
  label: ROLES[value].label,
}));

function InviteResult({ invite, onDone }: { invite: Invite; onDone: () => void }) {
  // El botón que tenía el foco ya no existe.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div ref={ref} tabIndex={-1}>
        <Alert tone="warning" title="Cópialo ahora">
          Al cerrar esta ventana no podrás volver a ver el link.
        </Alert>
      </div>
      <CopyField
        label="Link de invitación"
        value={invite.url}
        actionLabel="Copiar link"
        doneMessage="Link copiado."
        help={`Dura 72 horas: vence el ${formatDateTime(invite.expiresAt)}.`}
      />
      <p className="text-sm text-muted-foreground">
        No enviamos correos: compártelo tú con la persona. Sirve una sola vez y desde aquí no se
        puede consultar ni anular.
      </p>
      <DialogFooter>
        <Button variant="secondary" onClick={onDone}>
          Listo
        </Button>
      </DialogFooter>
    </div>
  );
}

export function InviteDialog() {
  const [open, setOpen] = useState(false);
  const [role, setRole] = useState<InviteRole>('viewer');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  // Solo en memoria de este componente; se borra al cerrar.
  const [invite, setInvite] = useState<Invite>();

  function handleOpenChange(next: boolean) {
    // Cerrar a media petición perdería un link ya creado.
    if (pending) return;
    setOpen(next);
    setInvite(undefined);
    setError(undefined);
    setRole('viewer');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(undefined);
    try {
      setInvite(await createInvite(role));
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden="true" className="size-4" />
          Invitar persona
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Invitar persona"
        description="Creamos un link para que la compartas con ella."
        // Un toque fuera (o en un aviso) no debe borrar el link.
        onInteractOutside={(event) => event.preventDefault()}
      >
        {invite ? (
          <InviteResult invite={invite} onDone={() => handleOpenChange(false)} />
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
            <SelectField
              label="Rol"
              help={ROLES[role].description}
              value={role}
              onValueChange={(next) => setRole(next === 'editor' ? 'editor' : 'viewer')}
              options={OPTIONS}
              disabled={pending}
            />
            <p className="text-sm text-muted-foreground">
              El link se muestra una sola vez: ten a mano dónde pegarlo.
            </p>
            {error && <Alert tone="error">{error}</Alert>}
            <DialogFooter>
              <Button type="submit" loading={pending}>
                Crear link
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
