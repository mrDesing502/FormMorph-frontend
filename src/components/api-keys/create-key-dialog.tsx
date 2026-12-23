import { Plus } from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import type { SessionScope } from '@/api/endpoints';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { CreateKeyForm } from './create-key-form';
import type { CreatedKey, NewKey, ScopeOption } from './schema';
import { SecretView } from './secret-view';
import { useKeepOpen } from './use-keep-open';

/**
 * La clave en claro vive solo en el estado de este componente y se borra al cerrar.
 * `onCreate` no debe usar `useMutation`: su resultado quedaría en la caché.
 */
export function CreateKeyDialog({
  sessionScope,
  scopes,
  notice,
  onCreate,
  describeError,
}: {
  sessionScope: SessionScope;
  scopes: readonly ScopeOption[];
  notice: ReactNode;
  onCreate: (input: NewKey) => Promise<CreatedKey>;
  describeError: (error: unknown, name: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<CreatedKey>();
  const [error, setError] = useState<string>();
  const [triedToClose, setTriedToClose] = useState(false);
  // Cerrar mientras se crea perdería la respuesta, y con ella la clave.
  const locked = pending || created !== undefined;

  const warn = useCallback(() => setTriedToClose(true), []);
  useKeepOpen(locked, sessionScope, warn);

  function reset() {
    setCreated(undefined);
    setError(undefined);
    setTriedToClose(false);
  }

  function close() {
    reset();
    setOpen(false);
  }

  function handleOpenChange(next: boolean) {
    if (!next && locked) return warn();
    reset();
    setOpen(next);
  }

  function keep(event: Event) {
    if (!locked) return;
    event.preventDefault();
    warn();
  }

  async function submit(input: NewKey) {
    if (pending) return;
    setPending(true);
    setError(undefined);
    setTriedToClose(false);
    try {
      setCreated(await onCreate(input));
      setTriedToClose(false);
    } catch (cause) {
      setError(describeError(cause, input.name));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" className="size-4" />
          Crear clave
        </Button>
      </DialogTrigger>
      <DialogContent
        title={created ? 'Copia tu clave ahora' : 'Nueva clave'}
        description={
          created
            ? 'Es la única vez que la verás.'
            : 'Elige solo los permisos que de verdad necesitas.'
        }
        onEscapeKeyDown={keep}
        onPointerDownOutside={keep}
      >
        {created ? (
          <SecretView created={created} triedToClose={triedToClose} onSaved={close} />
        ) : (
          <CreateKeyForm
            scopes={scopes}
            notice={notice}
            error={error}
            pending={pending}
            onSubmit={(input) => void submit(input)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
