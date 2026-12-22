import { Link } from "react-router";
import { Alert } from "@/components/ui/alert";

export type PublishFailure =
  | { kind: "unsaved" }
  | { kind: "request"; code: string; message: string; network: boolean };

export function PublishError({
  formId,
  failure,
  onLeave,
}: {
  formId: string;
  failure: PublishFailure;
  onLeave: () => void;
}) {
  if (failure.kind === "unsaved") {
    return (
      <Alert tone="error">
        No publicamos porque no se pudieron guardar tus cambios pendientes.
        Revísalos e intenta de nuevo.
      </Alert>
    );
  }
  return (
    <Alert tone="error">
      <p>{failure.message}</p>
      {failure.network && (
        <p>
          Antes de reintentar, revisa en «Versiones» si la publicación sí llegó.
        </p>
      )}
      {failure.code === "ANONYMOUS_SENSITIVE_FIELD" && (
        <p>
          Quita los datos sensibles en el editor o desactiva las respuestas
          anónimas.{" "}
          <Link
            to={`/app/formularios/${encodeURIComponent(formId)}/ajustes`}
            onClick={onLeave}
            className="inline-flex min-h-11 items-center rounded-control font-semibold underline underline-offset-4"
          >
            Ir a ajustes
          </Link>
        </p>
      )}
    </Alert>
  );
}
