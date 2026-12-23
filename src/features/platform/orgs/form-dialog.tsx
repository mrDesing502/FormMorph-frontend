import type { FormEvent, ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';

/** Diálogo con campos: no se cierra con un toque fuera ni mientras envía. */
export function FormDialog({
  title,
  description,
  submitLabel,
  pending,
  error,
  onSubmit,
  onClose,
  onCloseFocus,
  children,
}: {
  title: string;
  description: string;
  submitLabel: string;
  pending: boolean;
  error: string | undefined;
  onSubmit: () => void;
  onClose: () => void;
  onCloseFocus: (event: Event) => void;
  children: ReactNode;
}) {
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!pending) onSubmit();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent
        title={title}
        description={<span className="wrap-anywhere">{description}</span>}
        onInteractOutside={(event) => event.preventDefault()}
        onCloseAutoFocus={onCloseFocus}
      >
        <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
          {children}
          {error && <Alert tone="error">{error}</Alert>}
          <DialogFooter>
            <Button variant="secondary" disabled={pending} onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={pending}>
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
