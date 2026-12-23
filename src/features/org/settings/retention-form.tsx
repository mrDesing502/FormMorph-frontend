import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ErrorSummary } from '@/components/error-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { TextField } from '@/components/ui/text-field';
import { submitErrorMessage } from '@/lib/form-errors';
import { LeaveGuard } from '@/components/leave-guard';
import { useSaveRetention } from './org-api';
import {
  daysText,
  deletesMore,
  MAX_DAYS,
  parseDraft,
  toDraft,
  type RetentionDraft,
} from './retention-model';

const DAYS_ID = 'ajustes-retencion-dias';
const DAYS_ERROR = `Escribe un número entero de días entre 1 y ${MAX_DAYS}.`;

export function RetentionForm({ saved }: { saved: number | null }) {
  // Sin tocar nada, el formulario sigue lo que diga el servidor.
  const [draft, setDraft] = useState<RetentionDraft>();
  const [submitCount, setSubmitCount] = useState(0);
  const [result, setResult] = useState<'saved' | 'unchanged'>();
  const save = useSaveRetention();
  const confirmTrigger = useRef<HTMLButtonElement>(null);
  const notice = useRef<HTMLDivElement>(null);

  const values = draft ?? toDraft(saved);
  const next = parseDraft(values);
  const unsaved = draft !== undefined && next !== saved;
  // El plazo que borraría más datos, si es el caso.
  const shorter = typeof next === 'number' && deletesMore(next, saved) ? next : null;
  const needsConfirm = shorter !== null;
  const error = submitCount > 0 && next === undefined ? DAYS_ERROR : undefined;

  // El botón que confirma desaparece al guardar: el foco pasa al aviso.
  useEffect(() => {
    if (result !== 'saved') return;
    const timer = setTimeout(() => notice.current?.focus());
    return () => clearTimeout(timer);
  }, [result]);

  function change(patch: Partial<RetentionDraft>) {
    setDraft({ ...values, ...patch });
    setResult(undefined);
    save.reset();
  }

  async function persist(days: number | null) {
    const submitted = draft;
    setResult(undefined);
    await save.mutateAsync(days);
    // Si se siguió escribiendo mientras guardaba, lo escrito se queda.
    setDraft((current) => (current === submitted ? undefined : current));
    setSubmitCount(0);
    setResult('saved');
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (save.isPending) return;
    if (needsConfirm) {
      confirmTrigger.current?.click();
      return;
    }
    setSubmitCount((count) => count + 1);
    if (next === undefined) return;
    if (next === saved) {
      setResult('unchanged');
      return;
    }
    // El error queda en `save.error`.
    persist(next).catch(() => undefined);
  }

  return (
    <form
      noValidate
      aria-labelledby="ajustes-retencion"
      onSubmit={submit}
      className="flex flex-col gap-3 rounded-card border border-foreground/10 bg-card p-4"
    >
      <h2 id="ajustes-retencion" className="text-lg">
        Borrado automático
      </h2>
      <p className="text-muted-foreground">
        Borra las respuestas de todos los formularios cuando pasan los días que elijas.
      </p>
      <ErrorSummary
        errors={error ? [{ fieldId: DAYS_ID, message: error }] : []}
        submitCount={submitCount}
      />
      <CheckboxField
        label="Borrar las respuestas antiguas"
        checked={values.enabled}
        onChange={(event) => change({ enabled: event.target.checked })}
      />
      {values.enabled && (
        <TextField
          id={DAYS_ID}
          label="Días que se conservan"
          help={`De 1 a ${MAX_DAYS} días.`}
          inputMode="numeric"
          autoComplete="off"
          value={values.days}
          onChange={(event) => change({ days: event.target.value })}
          {...(error && { error })}
        />
      )}
      {save.error && !needsConfirm && (
        <Alert tone="error">
          {submitErrorMessage(save.error)} Lo que escribiste sigue aquí.
        </Alert>
      )}
      {save.error && needsConfirm && (
        <Alert tone="error">No se guardó el plazo. Lo que escribiste sigue aquí.</Alert>
      )}
      {result && !unsaved && (
        <div ref={notice} tabIndex={-1} className="rounded-control">
          <Alert tone={result === 'saved' ? 'success' : 'info'}>
            {result === 'saved' ? 'Cambios guardados.' : 'No hay cambios que guardar.'}
          </Alert>
        </div>
      )}
      {shorter !== null ? (
        <div className="self-start">
          <ConfirmDialog
            trigger={<Button ref={confirmTrigger}>Guardar retención</Button>}
            title={saved === null ? '¿Activar el borrado automático?' : '¿Acortar el plazo?'}
            description={`Se borrarán para siempre las respuestas de todos los formularios con más de ${daysText(shorter)}, también las que ya tienes. Las nuevas se borrarán al cumplir ese plazo. No se puede deshacer.`}
            actionLabel={saved === null ? 'Activar borrado' : 'Acortar plazo'}
            onConfirm={() => persist(shorter)}
            {...(save.error && { errorMessage: submitErrorMessage(save.error) })}
          />
        </div>
      ) : (
        <Button type="submit" loading={save.isPending} className="self-start">
          Guardar retención
        </Button>
      )}
      <LeaveGuard when={unsaved} />
    </form>
  );
}
