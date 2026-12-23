import { Inbox, SearchX, Send } from "lucide-react";
import { Link } from "react-router";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import { useCan } from "@/components/use-can";

export function NoResults({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      icon={SearchX}
      title="Nada con estos filtros"
      description="Prueba con otra versión o con otras fechas."
      action={
        <Button variant="secondary" onClick={onClear}>
          Ver todas las respuestas
        </Button>
      }
    />
  );
}

export function NoResponses({
  formId,
  published,
}: {
  formId: string;
  published: boolean;
}) {
  const canWrite = useCan()("forms.write");
  const base = `/app/formularios/${encodeURIComponent(formId)}`;
  if (!published) {
    return (
      <EmptyState
        icon={Send}
        title="Todavía no está publicado"
        description="Las respuestas llegan cuando publicas el formulario y compartes su link."
        action={
          canWrite && (
            <Link
              to={`${base}/editar`}
              className={buttonVariants({ variant: "secondary" })}
            >
              Ir al editor
            </Link>
          )
        }
      />
    );
  }
  return (
    <EmptyState
      icon={Inbox}
      title="Todavía no hay respuestas"
      description="Comparte el link y aquí aparecerá cada respuesta."
      action={
        <Link
          to={`${base}/compartir`}
          className={buttonVariants({ variant: "secondary" })}
        >
          Compartir formulario
        </Link>
      }
    />
  );
}
