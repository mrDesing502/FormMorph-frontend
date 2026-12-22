import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogClose, DialogContent, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { TextField } from '@/components/ui/text-field';
import { Row, Section } from '@/routes/dev/section';

const wait = () => new Promise<void>((resolve) => window.setTimeout(resolve, 1200));

export function OverlaysDemo() {
  return (
    <Section title="Diálogos y panel">
      <Row>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary">Abrir diálogo</Button>
          </DialogTrigger>
          <DialogContent title="Renombrar formulario" description="El link no cambia.">
            <TextField label="Nombre" defaultValue="Encuesta de satisfacción" />
            <DialogFooter>
              <DialogClose asChild>
                <Button>Guardar nombre</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Sheet>
          <SheetTrigger asChild>
            <Button variant="secondary">Abrir panel</Button>
          </SheetTrigger>
          <SheetContent title="Propiedades" description="Ajustes de la pregunta.">
            <TextField label="Texto de la pregunta" />
          </SheetContent>
        </Sheet>

        <ConfirmDialog
          trigger={<Button variant="destructive">Borrar formulario</Button>}
          title="¿Borrar este formulario?"
          description="Se perderán sus 24 respuestas. No se puede deshacer."
          actionLabel="Borrar formulario"
          onConfirm={wait}
        />
        <ConfirmDialog
          trigger={<Button variant="secondary">Borrado que falla</Button>}
          title="¿Borrar esta respuesta?"
          description="No se puede deshacer."
          actionLabel="Borrar respuesta"
          onConfirm={async () => {
            await wait();
            throw new Error('demo');
          }}
        />
      </Row>
    </Section>
  );
}
