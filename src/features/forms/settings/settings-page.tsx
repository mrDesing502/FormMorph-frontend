import { useQuery } from "@tanstack/react-query";
import { SearchX } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useParams } from "react-router";
import { ApiError, errorMessage } from "@/api/errors";
import { EmptyState } from "@/components/empty-state";
import { ErrorState } from "@/components/error-state";
import { Alert } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button-variants";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { formOptions } from "@/features/forms/api";
import { SettingsForm } from "./settings-form";

export function Component() {
  const { id = "" } = useParams();
  const { data: form, error, refetch, isFetching } = useQuery(formOptions(id));

  // Al archivar desaparece el botón que tenía el foco: pasa al aviso.
  const notice = useRef<HTMLDivElement>(null);
  const status = form?.status;
  const previous = useRef(status);
  useEffect(() => {
    const before = previous.current;
    previous.current = status;
    if (status !== "archived" || !before || before === "archived") return;
    // Después de que el diálogo suelte el foco.
    const timer = setTimeout(() => notice.current?.focus());
    return () => clearTimeout(timer);
  }, [status]);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 className="text-2xl">Ajustes del formulario</h1>
      {form ? (
        <>
          {form.status === "archived" && (
            <div ref={notice} tabIndex={-1} className="rounded-control">
              <Alert title="Formulario archivado">
                Ya no recibe respuestas y sus ajustes no se pueden cambiar.
              </Alert>
            </div>
          )}
          <SettingsForm key={form.id} form={form} />
        </>
      ) : error instanceof ApiError && error.code === "NOT_FOUND" ? (
        <EmptyState
          icon={SearchX}
          title="No encontramos este formulario"
          description="Puede que el enlace esté mal o que no pertenezca a tu organización."
          action={
            <Link
              to="/app/formularios"
              className={buttonVariants({ variant: "secondary" })}
            >
              Ver formularios
            </Link>
          }
        />
      ) : error ? (
        <ErrorState
          description={errorMessage(error)}
          action={{ onClick: () => void refetch(), loading: isFetching }}
        />
      ) : (
        <SkeletonGroup label="Cargando ajustes…">
          <Skeleton className="h-11" />
          <Skeleton className="h-11" />
          <Skeleton className="h-24" />
        </SkeletonGroup>
      )}
    </div>
  );
}
