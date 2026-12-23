import { RotateCw, Send } from 'lucide-react';
import { useEffect, useId, useRef, type FormEvent } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { StepActions } from './step-actions';
import type { useSubmit } from './use-submit';

const GENERIC_CONSENT =
  'Este formulario pide datos sensibles. Se enviarán a quien creó el formulario.';

export function ReviewStep({
  consentText,
  submit,
  onBack,
}: {
  consentText: string | null | undefined;
  submit: ReturnType<typeof useSubmit>;
  onBack: () => void;
}) {
  const consentId = useId();
  const trap = useRef<HTMLInputElement>(null);
  const { consentError } = submit;

  useEffect(() => {
    if (consentError) document.getElementById(consentId)?.focus();
  }, [consentError, consentId]);

  function send(event: FormEvent) {
    event.preventDefault();
    void submit.send(trap.current?.value ?? '');
  }

  return (
    <form noValidate onSubmit={send} className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col justify-center gap-4 py-6">
        <div className="flex flex-col gap-3">
          <h2 className="text-2xl md:text-3xl">Listo para enviar</h2>
          <p className="text-muted-foreground">
            Si quieres cambiar algo, usa «Atrás». Tus respuestas siguen ahí.
          </p>
        </div>
        {submit.needsConsent && (
          <div className="flex flex-col gap-2 rounded-card border bg-card p-3">
            <p className="whitespace-pre-line wrap-anywhere">{consentText || GENERIC_CONSENT}</p>
            <CheckboxField
              id={consentId}
              required
              label="Acepto el uso de mis datos (obligatorio)"
              checked={submit.given}
              error={consentError ? 'Marca esta casilla para poder enviar.' : undefined}
              onChange={(event) => submit.setGiven(event.target.checked)}
            />
          </div>
        )}
        {submit.askMarketing && (
          <CheckboxField
            label="Quiero recibir novedades y promociones (opcional)"
            help="No afecta el envío de tu respuesta."
            checked={submit.marketing}
            onChange={(event) => submit.setMarketing(event.target.checked)}
          />
        )}
        {/* Trampa para robots: fuera de pantalla y fuera del árbol de accesibilidad. */}
        <div data-trap aria-hidden="true" className="pointer-events-none absolute -left-[9999px]">
          <input
            ref={trap}
            type="text"
            name="fm-extra"
            tabIndex={-1}
            autoComplete="off"
            data-1p-ignore
            data-lpignore="true"
            data-bwignore
            data-form-type="other"
          />
        </div>
        {submit.notice && (
          <Alert tone="error">
            <p>{submit.notice.text}</p>
            {submit.notice.reload && (
              <Button
                variant="secondary"
                className="mt-2"
                onClick={() => window.location.reload()}
              >
                <RotateCw aria-hidden="true" className="size-4" />
                Recargar
              </Button>
            )}
          </Alert>
        )}
      </div>
      <StepActions onBack={onBack}>
        <Button
          type="submit"
          variant="highlight"
          size="lg"
          loading={submit.sending}
          // El segundo toque de un doble toque no envía (ni el que venía de «Siguiente»).
          onClick={(event) => {
            if (event.detail > 1) event.preventDefault();
          }}
        >
          <Send aria-hidden="true" className="size-5" />
          Enviar
        </Button>
      </StepActions>
    </form>
  );
}
