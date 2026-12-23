import { RotateCcw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { EmptyState } from '@/components/empty-state';
import { QuestionField } from '@/components/questions';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { cn } from '@/lib/cn';
import type { FieldDef, FormSettings } from '@/lib/form-schema';
import { DeviceToggle, type Device } from './device-toggle';
import { usePreview } from './use-preview';

export type FormPreviewProps = {
  title: string;
  fields: readonly FieldDef[];
  settings: FormSettings;
  /** Qué decir cuando no hay preguntas. */
  emptyDescription?: string;
};

/** Se puede responder para probar la lógica; nada se envía ni se guarda. */
export function FormPreview({
  title,
  fields,
  settings,
  emptyDescription = 'Agrega una pregunta para ver cómo se verá tu formulario.',
}: FormPreviewProps) {
  const [device, setDevice] = useState<Device>('mobile');
  const preview = usePreview(fields);
  const { errorCount } = preview;

  function submit(event: FormEvent) {
    event.preventDefault();
    preview.test();
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <DeviceToggle device={device} onChange={setDevice} />
      <div
        data-device={device}
        className={cn(
          'elevation-rest @container mx-auto w-full min-w-0 rounded-block border p-4',
          device === 'mobile' ? 'max-w-sm' : 'max-w-3xl',
        )}
      >
        <h2 className="text-xl wrap-anywhere">{title.trim() || 'Formulario sin título'}</h2>
        {fields.length === 0 ? (
          <EmptyState
            title="Aún no hay preguntas"
            description={emptyDescription}
          />
        ) : (
          <form
            key={preview.round}
            noValidate
            onSubmit={submit}
            className="mt-4 flex flex-col gap-6"
          >
            {preview.questions.map(({ field, required }) => (
              <QuestionField
                key={field.fieldKey}
                id={preview.controlId(field.fieldKey)}
                field={field}
                required={required}
                value={preview.answers[field.fieldKey]}
                error={preview.errors[field.fieldKey]}
                onChange={(value) => preview.setAnswer(field, value)}
              />
            ))}
            {settings.consentText && (
              <div className="flex flex-col gap-1 rounded-card bg-muted p-3 text-sm">
                <p className="whitespace-pre-line wrap-anywhere">{settings.consentText}</p>
                <CheckboxField
                  label="Acepto"
                  help="Solo informativo: en la vista previa no se marca."
                  checked={false}
                  disabled
                  readOnly
                />
              </div>
            )}
            <div aria-live="polite">
              {errorCount > 0 && (
                <Alert tone="error">
                  {errorCount === 1
                    ? 'Revisa 1 respuesta.'
                    : `Revisa ${errorCount} respuestas.`}
                </Alert>
              )}
              {preview.passed && (
                <Alert tone="success" title="Las respuestas serían válidas">
                  Es una prueba: no se envió ni se guardó nada.
                </Alert>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Probar envío</Button>
              <Button variant="secondary" onClick={preview.reset}>
                <RotateCcw aria-hidden="true" className="size-4" />
                Reiniciar
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
