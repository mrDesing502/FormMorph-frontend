import { EyeOff, Lock } from "lucide-react";
import { useEffect, useRef } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { useReveal } from "./use-reveal";

export function RevealControl({
  data,
  pending,
  error,
  reveal,
  hide,
}: ReturnType<typeof useReveal>) {
  const shown = data !== null;
  const trigger = useRef<HTMLButtonElement>(null);
  const hideButton = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  const hidByHand = useRef(false);

  // El botón se reemplaza: el foco lo sigue solo tras una acción de la persona.
  useEffect(() => {
    if (shown && asked.current) hideButton.current?.focus();
    if (!shown && hidByHand.current) trigger.current?.focus();
    if (shown) asked.current = false;
    hidByHand.current = false;
  }, [shown]);

  return (
    <div className="flex flex-col items-start gap-2">
      {shown ? (
        <Button
          ref={hideButton}
          variant="secondary"
          onClick={() => {
            hidByHand.current = true;
            hide();
          }}
        >
          <EyeOff aria-hidden="true" className="size-4" />
          Ocultar datos protegidos
        </Button>
      ) : (
        <ConfirmDialog
          trigger={
            <Button ref={trigger} variant="secondary" loading={pending}>
              <Lock aria-hidden="true" className="size-4" />
              Revelar datos protegidos
            </Button>
          }
          title="¿Revelar los datos protegidos?"
          description="Quedará registrado quién los vio y cuándo. Revélalos solo si de verdad los necesitas."
          actionLabel="Revelar datos"
          // No devuelve la promesa: el diálogo cierra y el error se muestra en la pantalla.
          onConfirm={() => {
            asked.current = true;
            void reveal();
          }}
        />
      )}
      {error && (
        <Alert tone="error">No pudimos revelar los datos. {error}</Alert>
      )}
      <p role="status" className="sr-only">
        {shown ? "Se mostraron los datos protegidos." : ""}
      </p>
    </div>
  );
}
