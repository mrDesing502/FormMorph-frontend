import { Trash2 } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { ErrorSummary } from '@/components/error-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { EraseDialog } from './erase-dialog';
import { KIND_LABEL, validate, type EraseKind } from './erase-model';
import { EraseResult } from './erase-result';
import { useErase } from './use-erase';

const VALUE_ID = 'ajustes-olvido-dato';
const KINDS: readonly EraseKind[] = ['email', 'phone'];

export function EraseSection() {
  const [kind, setKind] = useState<EraseKind>('email');
  // El dato personal vive solo en este estado.
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();
  const [submitCount, setSubmitCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [deleted, setDeleted] = useState<number>();
  const { erase, pending, failure, clearFailure } = useErase();
  const trigger = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLDivElement>(null);

  function edit(next: string) {
    setValue(next);
    setError(undefined);
    setDeleted(undefined);
    clearFailure();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const problem = validate(kind, value);
    setError(problem);
    setSubmitCount((count) => count + 1);
    if (problem) return;
    clearFailure();
    setDeleted(undefined);
    setOpen(true);
  }

  async function confirm() {
    const count = await erase(kind, value);
    if (count === undefined) return;
    setValue('');
    setSubmitCount(0);
    setDeleted(count);
    setOpen(false);
  }

  return (
    <section
      aria-labelledby="ajustes-olvido"
      className="flex flex-col gap-3 rounded-card border border-destructive bg-card p-4"
    >
      <h2 id="ajustes-olvido" className="text-lg">
        Derecho al olvido
      </h2>
      <p className="text-muted-foreground">
        Borra las respuestas de una persona cuando te lo pida.
      </p>
      <ul className="list-disc pl-5 text-sm text-muted-foreground">
        <li>Busca en todas las preguntas de tipo Correo o Teléfono, en todos los formularios.</li>
        <li>No busca en textos libres.</li>
        <li>No cambia los archivos que ya exportaste.</li>
      </ul>
      <form noValidate aria-labelledby="ajustes-olvido" onSubmit={submit} className="flex flex-col gap-3">
        <ErrorSummary
          errors={error ? [{ fieldId: VALUE_ID, message: error }] : []}
          submitCount={submitCount}
        />
        <fieldset className="flex flex-wrap gap-2">
          <legend className="mb-1 text-sm font-semibold">Buscar por</legend>
          {KINDS.map((option) => (
            <label
              key={option}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-control px-2 capitalize hover:bg-muted"
            >
              <input
                type="radio"
                name="ajustes-olvido-tipo"
                className="size-5 cursor-pointer accent-primary"
                checked={kind === option}
                onChange={() => {
                  setKind(option);
                  edit('');
                }}
              />
              {KIND_LABEL[option]}
            </label>
          ))}
        </fieldset>
        <TextField
          id={VALUE_ID}
          label={kind === 'email' ? 'Correo de la persona' : 'Teléfono de la persona'}
          inputMode={kind === 'email' ? 'email' : 'tel'}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={value}
          onChange={(event) => edit(event.target.value)}
          {...(error && { error })}
        />
        {failure && !open && <Alert tone="error">{failure}</Alert>}
        <Button ref={trigger} type="submit" variant="destructive" className="self-start">
          <Trash2 aria-hidden="true" className="size-4" />
          Borrar respuestas
        </Button>
      </form>
      {deleted !== undefined && <EraseResult ref={result} deleted={deleted} />}
      <EraseDialog
        open={open}
        kind={kind}
        value={value}
        pending={pending}
        failure={failure}
        onConfirm={() => void confirm()}
        onClose={() => setOpen(false)}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          (result.current ?? trigger.current)?.focus();
        }}
      />
    </section>
  );
}
