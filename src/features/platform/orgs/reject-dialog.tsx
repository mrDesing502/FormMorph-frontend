import { useState } from 'react';
import { z } from 'zod';
import { ErrorSummary } from '@/components/error-summary';
import { TextareaField } from '@/components/ui/text-field';
import { rejectOrg, type Org } from './api';
import { FormDialog } from './form-dialog';
import { useOrgChange } from './use-org-change';

const FIELD_ID = 'org-motivo';
const reasonSchema = z.string().trim().min(2).max(500);
const REASON_ERROR = 'Escribe el motivo, de 2 a 500 caracteres.';

export function RejectDialog({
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
  const [reason, setReason] = useState('');
  const [submitCount, setSubmitCount] = useState(0);
  const { pending, error, send } = useOrgChange(outcomes);
  const parsed = reasonSchema.safeParse(reason);
  const fieldError = submitCount > 0 && !parsed.success ? REASON_ERROR : undefined;

  function submit() {
    setSubmitCount((count) => count + 1);
    if (parsed.success) void send(() => rejectOrg(org.id, parsed.data));
  }

  return (
    <FormDialog
      title="Rechazar solicitud"
      description={`La solicitud de ${org.orgName} quedará rechazada. No se puede deshacer.`}
      submitLabel="Rechazar solicitud"
      pending={pending}
      error={error}
      onSubmit={submit}
      onClose={onClose}
      onCloseFocus={onCloseFocus}
    >
      <ErrorSummary
        errors={fieldError ? [{ fieldId: FIELD_ID, message: fieldError }] : []}
        submitCount={submitCount}
      />
      <TextareaField
        id={FIELD_ID}
        label="Motivo del rechazo"
        help="Solo lo ve el equipo de la plataforma. Quien hizo la solicitud no lo ve ni recibe un aviso."
        maxLength={500}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        {...(fieldError && { error: fieldError })}
      />
    </FormDialog>
  );
}
