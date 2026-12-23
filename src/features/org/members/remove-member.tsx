import { useQueryClient } from '@tanstack/react-query';
import { UserMinus } from 'lucide-react';
import { useState } from 'react';
import { ApiError, errorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { sessions } from '@/lib/session';
import { forgetMember, removeMember, type Member } from './api';
import { memberLabel } from './roles';

export type Removed = { userId: string; message: string };

export function RemoveMember({
  member,
  isSelf,
  onRemoved,
}: {
  member: Member;
  isSelf: boolean;
  onRemoved: (removed: Removed) => void;
}) {
  const client = useQueryClient();
  const [error, setError] = useState<string>();
  const label = memberLabel(member);

  function done(message: string) {
    forgetMember(client, member.userId);
    onRemoved({ userId: member.userId, message });
  }

  async function confirm() {
    setError(undefined);
    try {
      await removeMember(member.userId);
    } catch (cause) {
      if (cause instanceof ApiError && cause.status === 404) {
        done(`${label} ya no estaba en la organización. Actualizamos la lista.`);
        return;
      }
      setError(errorMessage(cause));
      // El diálogo sigue abierto y muestra el mensaje.
      throw cause;
    }
    if (isSelf) sessions.clear('org');
    else done(`Quitaste a ${label}.`);
  }

  return (
    <ConfirmDialog
      trigger={
        <Button
          variant="secondary"
          aria-label={isSelf ? 'Quitarme de la organización' : `Quitar a ${label}`}
        >
          <UserMinus aria-hidden="true" className="size-4" />
          {isSelf ? 'Quitarme' : 'Quitar'}
        </Button>
      }
      title={isSelf ? '¿Salir de la organización?' : `¿Quitar a ${label}?`}
      description={
        isSelf
          ? 'Vas a quitarte a ti. Se cerrará tu sesión y para volver necesitarás una invitación nueva, que no puede ser de propietario. Las API keys que creaste siguen activas hasta que alguien las revoque en «API keys».'
          : `${label} dejará de ser parte de la organización. Puede tardar hasta 15 minutos en perder el acceso de lectura. Las API keys que creó siguen activas hasta que las revoques en «API keys».`
      }
      actionLabel={isSelf ? 'Salir de la organización' : 'Quitar de la organización'}
      errorMessage={error}
      onConfirm={confirm}
    />
  );
}
