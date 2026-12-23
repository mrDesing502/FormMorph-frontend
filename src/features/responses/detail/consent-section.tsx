import { CircleCheck, CircleX } from "lucide-react";
import { formatDateTime } from "@/lib/dates";
import type { Consent } from "../api";

function Choice({ label, given }: { label: string; given: boolean }) {
  const Icon = given ? CircleCheck : CircleX;
  return (
    <div className="flex items-start gap-2">
      <Icon
        aria-hidden="true"
        className={
          given
            ? "size-5 shrink-0 text-primary"
            : "size-5 shrink-0 text-muted-foreground"
        }
      />
      <p>
        {label}: <strong>{given ? "aceptado" : "no aceptado"}</strong>
      </p>
    </div>
  );
}

export function ConsentSection({ consent }: { consent: Consent | null }) {
  return (
    <section aria-labelledby="consentimiento" className="flex flex-col gap-3">
      <h2 id="consentimiento" className="text-lg">
        Consentimiento
      </h2>
      {!consent ? (
        <p className="text-muted-foreground">
          Esta respuesta no tiene un consentimiento registrado. Pasa cuando el
          formulario no lo pedía.
        </p>
      ) : (
        <>
          {consent.text ? (
            <blockquote className="rounded-control bg-muted p-3 text-sm whitespace-pre-line wrap-anywhere">
              {consent.text}
            </blockquote>
          ) : (
            <p className="text-muted-foreground">
              No se guardó un texto de consentimiento.
            </p>
          )}
          <Choice label="Uso de sus datos" given={consent.given} />
          <Choice label="Mensajes de marketing" given={consent.marketing} />
          <p className="text-sm text-muted-foreground">
            Registrado el {formatDateTime(consent.timestamp)}
          </p>
        </>
      )}
    </section>
  );
}
