import { Check } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CopyField } from '@/components/copy-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import type { CreatedKey } from './schema';

export function SecretView({
  created,
  triedToClose,
  onSaved,
}: {
  created: CreatedKey;
  triedToClose: boolean;
  onSaved: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.querySelector('input')?.focus(), []);

  return (
    <div ref={ref} className="flex min-w-0 flex-col gap-4">
      <CopyField
        label={`Clave «${created.name}»`}
        value={created.key}
        actionLabel="Copiar clave"
        doneMessage="Clave copiada."
        help="Guárdala en un gestor de contraseñas. No la pegues en chats ni en repositorios."
      />
      {triedToClose && (
        <Alert tone="error">
          Todavía no cierres: copia la clave y luego pulsa «Ya la guardé». No podrás verla de nuevo.
        </Alert>
      )}
      <DialogFooter>
        <Button variant="secondary" onClick={onSaved}>
          <Check aria-hidden="true" className="size-4" />
          Ya la guardé
        </Button>
      </DialogFooter>
    </div>
  );
}
