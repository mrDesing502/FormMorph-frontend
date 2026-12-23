import { Ban } from 'lucide-react';
import { useState } from 'react';
import { errorMessage } from '@/api/errors';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export function RevokeKey({ name, onRevoke }: { name: string; onRevoke: () => Promise<unknown> }) {
  const [failure, setFailure] = useState<string>();

  async function revoke() {
    try {
      await onRevoke();
    } catch (error) {
      setFailure(errorMessage(error));
      throw error;
    }
  }

  return (
    <ConfirmDialog
      trigger={
        <Button variant="secondary" className="self-start" aria-label={`Revocar la clave ${name}`}>
          <Ban aria-hidden="true" className="size-4" />
          Revocar
        </Button>
      }
      title={`¿Revocar la clave «${name}»?`}
      description="Todo lo que use esta clave dejará de funcionar de inmediato. No se puede deshacer."
      actionLabel="Revocar clave"
      errorMessage={failure}
      onConfirm={revoke}
    />
  );
}
