import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';

export function ConfirmDiscard({
  open,
  description,
  actionLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  description: string;
  actionLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent title="¿Descartar lo que hiciste?" description={description}>
        <DialogFooter>
          <Button variant="secondary" onClick={onCancel}>
            Seguir editando
          </Button>
          <Button variant="destructive" onClick={onConfirm}>
            {actionLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
