import { AlertDialog } from 'radix-ui';
import { useState, type ReactElement, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { DialogFooter } from '@/components/ui/dialog';
import { MODAL_CLASS, OVERLAY_CLASS } from '@/components/ui/overlay-class';
import { cn } from '@/lib/cn';

type ConfirmDialogProps = {
  trigger: ReactElement;
  title: string;
  /** Qué se pierde y que no se puede deshacer. */
  description: ReactNode;
  /** La acción concreta («Borrar formulario»), nunca «Aceptar». */
  actionLabel: string;
  cancelLabel?: string;
  /** Si devuelve una promesa, el diálogo espera; si falla, sigue abierto con el error. */
  onConfirm: () => unknown;
  errorMessage?: string;
};

export function ConfirmDialog({
  trigger,
  title,
  description,
  actionLabel,
  cancelLabel = 'Cancelar',
  onConfirm,
  errorMessage = 'No se pudo completar. Inténtalo de nuevo.',
}: ConfirmDialogProps) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  function handleOpenChange(next: boolean) {
    if (pending) return;
    setFailed(false);
    setOpen(next);
  }

  async function confirm() {
    setPending(true);
    setFailed(false);
    try {
      await onConfirm();
      setOpen(false);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }

  return (
    <AlertDialog.Root open={open} onOpenChange={handleOpenChange}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={OVERLAY_CLASS} />
        <AlertDialog.Content
          className={cn('elevation-floating fixed z-50 flex flex-col gap-4 overflow-y-auto p-6', MODAL_CLASS)}
        >
          <AlertDialog.Title className="font-display text-xl font-semibold break-words">
            {title}
          </AlertDialog.Title>
          <AlertDialog.Description className="text-muted-foreground">
            {description}
          </AlertDialog.Description>
          {failed && <Alert tone="error">{errorMessage}</Alert>}
          <DialogFooter>
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" disabled={pending}>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
            <Button variant="destructive" loading={pending} onClick={() => void confirm()}>
              {actionLabel}
            </Button>
          </DialogFooter>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
