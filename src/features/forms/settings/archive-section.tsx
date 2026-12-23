import { Archive } from "lucide-react";
import { errorMessage } from "@/api/errors";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useArchiveForm } from "@/features/forms/api";

export function ArchiveSection({
  formId,
  title,
}: {
  formId: string;
  title: string;
}) {
  const archive = useArchiveForm(formId);

  return (
    <section
      aria-labelledby="ajustes-archivar"
      className="flex flex-col items-start gap-3 rounded-card border border-destructive bg-card p-4"
    >
      <h2 id="ajustes-archivar" className="text-lg">
        Archivar formulario
      </h2>
      <p className="text-muted-foreground">
        Úsalo cuando ya no lo necesites. No se puede deshacer.
      </p>
      <ConfirmDialog
        trigger={
          <Button variant="secondary">
            <Archive aria-hidden="true" className="size-4" />
            Archivar
          </Button>
        }
        title={`¿Archivar «${title}»?`}
        description="Deja de recibir respuestas y no lo podrás editar ni reactivar. Las respuestas que ya tiene se conservan. No se puede deshacer."
        actionLabel="Archivar formulario"
        onConfirm={() => archive.mutateAsync()}
        {...(archive.error && { errorMessage: errorMessage(archive.error) })}
      />
    </section>
  );
}
