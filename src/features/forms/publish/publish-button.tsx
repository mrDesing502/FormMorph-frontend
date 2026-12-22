import { Check, Rocket } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ApiError, errorMessage, NetworkError } from "@/api/errors";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button-variants";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { usePublishForm } from "@/features/forms/api";
import { PublishError, type PublishFailure } from "./publish-error";

const CHECK_MS = 4000;

export function PublishButton({
  formId,
  currentVersion,
  disabled = false,
  questionCount,
  beforePublish,
  onSending,
  onPublished,
  onError,
}: {
  formId: string;
  currentVersion: number;
  disabled?: boolean;
  /** Guarda lo pendiente. Si devuelve `false`, no se publica. */
  beforePublish: () => Promise<boolean>;
  questionCount?: number;
  /** Justo antes de enviar la publicación. */
  onSending?: () => void;
  onPublished?: (version: number) => void;
  onError?: (code: string) => void;
}) {
  const publish = usePublishForm(formId);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<PublishFailure>();
  const [published, setPublished] = useState<number>();
  const [next, setNext] = useState(currentVersion + 1);
  const [checked, setChecked] = useState(false);
  // El estado tarda un render: esto corta un doble clic.
  const busy = useRef(false);

  useEffect(() => {
    if (!checked) return;
    const timer = setTimeout(() => setChecked(false), CHECK_MS);
    return () => clearTimeout(timer);
  }, [checked]);

  function handleOpenChange(value: boolean) {
    if (busy.current) return;
    if (value) {
      setFailure(undefined);
      setPublished(undefined);
      setNext(currentVersion + 1);
    }
    setOpen(value);
  }

  async function confirm() {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setFailure(undefined);
    try {
      // Si guardar lanza, cuenta igual que un `false`.
      const ready = await beforePublish().catch(() => false);
      if (!ready) {
        setFailure({ kind: "unsaved" });
        return;
      }
      onSending?.();
      const { version } = await publish.mutateAsync();
      setPublished(version);
      setChecked(true);
      onPublished?.(version);
    } catch (error) {
      const network = error instanceof NetworkError;
      const code =
        error instanceof ApiError
          ? error.code
          : network
            ? "NETWORK_ERROR"
            : "UNKNOWN_ERROR";
      setFailure({
        kind: "request",
        code,
        message: errorMessage(error),
        network,
      });
      onError?.(code);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  const done = published !== undefined;
  const share = useRef<HTMLAnchorElement>(null);
  // El botón que tenía el foco desaparece al publicar.
  useEffect(() => {
    if (done) share.current?.focus();
  }, [done]);
  const noFields = failure?.kind === "request" && failure.code === "NO_FIELDS";
  const empty = !done && questionCount === 0;
  const archived =
    failure?.kind === "request" && failure.code === "FORM_ARCHIVED";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="highlight" disabled={disabled} loading={pending}>
          {checked ? (
            <Check aria-hidden="true" className="size-4 animate-fade-in" />
          ) : (
            <Rocket aria-hidden="true" className="size-4" />
          )}
          {checked ? "Publicado" : "Publicar"}
        </Button>
      </DialogTrigger>
      <DialogContent
        title={
          done
            ? `Versión ${published} publicada`
            : empty
              ? "Todavía no puedes publicar"
              : `¿Publicar la versión ${next}?`
        }
        description={
          done
            ? "Ya puedes compartir el formulario."
            : empty
              ? "Agrega al menos una pregunta antes de publicar."
              : `Se crea la versión ${next} con lo que ves ahora. Las versiones anteriores y sus respuestas no cambian.`
        }
      >
        {failure && (
          <PublishError
            formId={formId}
            failure={failure}
            onLeave={() => setOpen(false)}
          />
        )}
        {pending && <Alert>Publicando…</Alert>}
        {done && <Alert tone="success">Versión {published} publicada.</Alert>}
        <DialogFooter>
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => handleOpenChange(false)}
          >
            {done || archived || empty || noFields ? "Entendido" : "Cancelar"}
          </Button>
          {done ? (
            <Link
              ref={share}
              to={`/app/formularios/${encodeURIComponent(formId)}/compartir`}
              className={buttonVariants()}
              onClick={() => setOpen(false)}
            >
              Compartir formulario
            </Link>
          ) : (
            !archived &&
            !noFields &&
            !empty && (
              <Button
                variant="highlight"
                loading={pending}
                onClick={() => void confirm()}
              >
                {failure ? "Reintentar" : "Publicar ahora"}
              </Button>
            )
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
