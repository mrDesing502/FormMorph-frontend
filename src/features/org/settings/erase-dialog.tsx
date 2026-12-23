import { useState, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { TextField } from '@/components/ui/text-field';
import { KIND_LABEL, normalize, type EraseKind } from './erase-model';

type EraseDialogProps = {
  open: boolean;
  kind: EraseKind;
  value: string;
  pending: boolean;
  failure: string | undefined;
  onConfirm: () => void;
  onClose: () => void;
  /** Sin un disparador de Radix, el foco al cerrar lo decide quien abre. */
  onCloseAutoFocus: (event: Event) => void;
};

export function EraseDialog({ open, onClose, onCloseAutoFocus, pending, ...props }: EraseDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !pending && onClose()}>
      <DialogContent
        title="¿Borrar las respuestas de esta persona?"
        description={`Se borran para siempre, en todos los formularios. No se puede deshacer. Para confirmar, escribe de nuevo el ${KIND_LABEL[props.kind]}.`}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <Confirmation {...props} pending={pending} onClose={onClose} />
      </DialogContent>
    </Dialog>
  );
}

/** Se monta con el diálogo: lo escrito se descarta al cerrarlo. */
function Confirmation({
  kind,
  value,
  pending,
  failure,
  onConfirm,
  onClose,
}: Omit<EraseDialogProps, 'open' | 'onCloseAutoFocus'>) {
  const [repeated, setRepeated] = useState('');
  const matches = normalize(kind, repeated) === normalize(kind, value);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (matches && !pending) onConfirm();
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      <TextField
        label={`Repite el ${KIND_LABEL[kind]}`}
        help="El botón se activa cuando los dos coinciden."
        inputMode={kind === 'email' ? 'email' : 'tel'}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={repeated}
        onChange={(event) => setRepeated(event.target.value)}
      />
      {failure && <Alert tone="error">{failure}</Alert>}
      <DialogFooter>
        <Button variant="secondary" disabled={pending} onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" variant="destructive" disabled={!matches} loading={pending}>
          Borrar respuestas
        </Button>
      </DialogFooter>
    </form>
  );
}
