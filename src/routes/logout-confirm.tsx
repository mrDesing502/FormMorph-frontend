import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';

export function LogoutConfirm({
  open,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent
        title="Tienes cambios sin guardar"
        description="Si cierras sesión ahora, los pierdes."
      >
        <DialogFooter>
          <Button variant="destructive" onClick={onConfirm}>
            Cerrar sesión sin guardar
          </Button>
          <Button onClick={onCancel}>Seguir editando</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
