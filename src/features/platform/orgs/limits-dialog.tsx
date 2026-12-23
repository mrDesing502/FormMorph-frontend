import { useState } from 'react';
import { z } from 'zod';
import { ErrorSummary } from '@/components/error-summary';
import { TextField } from '@/components/ui/text-field';
import { updateOrgLimits, type Org, type OrgLimits } from './api';
import { FormDialog } from './form-dialog';
import { useOrgChange } from './use-org-change';

const FIELDS = [
  { name: 'maxForms', id: 'org-max-formularios', label: 'Formularios como máximo', max: 10_000 },
  {
    name: 'maxResponsesPerMonth',
    id: 'org-max-respuestas',
    label: 'Respuestas al mes como máximo',
    max: 10_000_000,
  },
] as const;

/** Solo dígitos: `Number` aceptaría «1e3», «0x10» o un campo vacío. */
const whole = (max: number) =>
  z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().max(max));

const number = new Intl.NumberFormat('es-GT');

export function LimitsDialog({
  org,
  onClose,
  onCloseFocus,
  ...outcomes
}: {
  org: Org;
  onClose: () => void;
  onCloseFocus: (event: Event) => void;
  onChanged: (org: Org) => void;
  onStale: (error: unknown) => void;
  onUnknown: () => void;
}) {
  // Lo que había al abrir: solo se envía lo que la persona cambió.
  const [initial] = useState(org.limits);
  const [values, setValues] = useState({
    maxForms: String(initial.maxForms),
    maxResponsesPerMonth: String(initial.maxResponsesPerMonth),
  });
  const [submitCount, setSubmitCount] = useState(0);
  const [unchanged, setUnchanged] = useState(false);
  const { pending, error, send } = useOrgChange(outcomes);

  const fields = FIELDS.map((field) => {
    const parsed = whole(field.max).safeParse(values[field.name]);
    const message =
      submitCount > 0 && !parsed.success
        ? `${field.label}: escribe un número entero de 0 a ${number.format(field.max)}.`
        : undefined;
    return { ...field, parsed, message };
  });

  function submit() {
    setSubmitCount((count) => count + 1);
    setUnchanged(false);
    const changes: Partial<OrgLimits> = {};
    for (const { name, parsed } of fields) {
      if (!parsed.success) return;
      if (parsed.data !== initial[name]) changes[name] = parsed.data;
    }
    if (Object.keys(changes).length === 0) return setUnchanged(true);
    void send(() => updateOrgLimits(org.id, changes));
  }

  return (
    <FormDialog
      title="Cambiar límites"
      description={`Límites de ${org.orgName}.`}
      submitLabel="Guardar límites"
      pending={pending}
      error={error ?? (unchanged ? 'No cambiaste ningún límite.' : undefined)}
      onSubmit={submit}
      onClose={onClose}
      onCloseFocus={onCloseFocus}
    >
      <ErrorSummary
        errors={fields.flatMap(({ id, message }) => (message ? [{ fieldId: id, message }] : []))}
        submitCount={submitCount}
      />
      {fields.map(({ name, id, label, message }) => (
        <TextField
          key={name}
          id={id}
          label={label}
          inputMode="numeric"
          autoComplete="off"
          value={values[name]}
          onChange={(event) => {
            setUnchanged(false);
            setValues((current) => ({ ...current, [name]: event.target.value }));
          }}
          {...(message && { error: message })}
        />
      ))}
    </FormDialog>
  );
}
