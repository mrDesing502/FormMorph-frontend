import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { formatDateTime } from '@/lib/dates';
import { submitErrorMessage } from '@/lib/form-errors';
import { errorCode, isUnknownOutcome, reactivateOrg, suspendOrg, type Org } from './api';
import { StatusBadge } from './status-badge';

export type DialogKind = 'approve' | 'invite' | 'reject' | 'limits';

const SUSPEND_WARNING =
  'Sus integrantes no podrán iniciar sesión, sus formularios públicos dejarán de recibir respuestas y sus API keys (también las de MCP) dejarán de funcionar. Quien ya tenga la sesión abierta puede seguir hasta 15 minutos, sin revelar datos sensibles ni exportar. Suspender no borra datos y puedes reactivarla.';

const number = new Intl.NumberFormat('es-GT');

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}

export function OrgDetail({
  org,
  onDialog,
  onChanged,
  onStale,
  onUnknown,
}: {
  org: Org;
  onDialog: (kind: DialogKind) => void;
  onChanged: (org: Org, message: string) => void;
  /** El estado ya no era el que se veía, o la organización no existe. */
  onStale: (error: unknown) => void;
  onUnknown: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [suspendError, setSuspendError] = useState<string>();
  const [reactivateError, setReactivateError] = useState<string>();
  const [reactivating, setReactivating] = useState(false);

  // Al elegir una organización, el foco pasa a su ficha.
  useEffect(() => heading.current?.focus(), []);

  const isStale = (error: unknown) =>
    errorCode(error) === 'INVALID_ORG_STATUS' || errorCode(error) === 'NOT_FOUND';

  function failureMessage(error: unknown) {
    if (!isUnknownOutcome(error)) return submitErrorMessage(error);
    onUnknown();
    return 'No sabemos si el cambio se guardó. Actualizamos la lista: revisa antes de repetirlo.';
  }

  async function suspend() {
    setSuspendError(undefined);
    try {
      onChanged(await suspendOrg(org.id), `Suspendiste a ${org.orgName}.`);
    } catch (error) {
      if (isStale(error)) return onStale(error);
      setSuspendError(failureMessage(error));
      // El diálogo se queda abierto con el aviso.
      throw error;
    }
  }

  async function reactivate() {
    setReactivating(true);
    setReactivateError(undefined);
    try {
      onChanged(await reactivateOrg(org.id), `Reactivaste a ${org.orgName}.`);
    } catch (error) {
      if (isStale(error)) onStale(error);
      else setReactivateError(failureMessage(error));
    } finally {
      setReactivating(false);
    }
  }

  return (
    <section
      aria-labelledby="org-ficha"
      className="elevation-rest flex min-w-0 flex-col gap-4 rounded-card border p-4"
    >
      <div className="flex min-w-0 flex-col items-start gap-2">
        <h2 id="org-ficha" ref={heading} tabIndex={-1} className="w-full text-lg wrap-anywhere">
          {org.orgName}
        </h2>
        <StatusBadge status={org.status} />
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <Item label="Industria">{org.industry}</Item>
        <Item label="Solicitada">{formatDateTime(org.createdAt)}</Item>
        <Item label="Persona de contacto">{org.contactName}</Item>
        <Item label="Correo">{org.contactEmail}</Item>
        <Item label="Teléfono">{org.contactPhone}</Item>
        <Item label="Formularios como máximo">{number.format(org.limits.maxForms)}</Item>
        <Item label="Respuestas al mes como máximo">
          {number.format(org.limits.maxResponsesPerMonth)}
        </Item>
        {org.status === 'rejected' && org.rejectionReason && (
          <Item label="Motivo del rechazo">{org.rejectionReason}</Item>
        )}
      </dl>
      {org.status === 'active' && (
        <p className="text-sm text-muted-foreground">
          «Crear link nuevo» sirve solo si todavía no tiene persona propietaria, y anula el link
          anterior.
        </p>
      )}
      {reactivateError && <Alert tone="error">{reactivateError}</Alert>}
      <div className="flex flex-wrap gap-2">
        {org.status === 'pending' && (
          <>
            <Button onClick={() => onDialog('approve')}>Aprobar</Button>
            <Button variant="secondary" onClick={() => onDialog('reject')}>
              Rechazar
            </Button>
          </>
        )}
        {org.status === 'active' && (
          <Button onClick={() => onDialog('invite')}>Crear link nuevo</Button>
        )}
        {org.status === 'suspended' && (
          <Button loading={reactivating} onClick={() => void reactivate()}>
            Reactivar
          </Button>
        )}
        <Button variant="secondary" onClick={() => onDialog('limits')}>
          Cambiar límites
        </Button>
        {org.status === 'active' && (
          <ConfirmDialog
            trigger={<Button variant="destructive">Suspender</Button>}
            title={`¿Suspender a ${org.orgName}?`}
            description={SUSPEND_WARNING}
            actionLabel="Suspender organización"
            onConfirm={suspend}
            {...(suspendError && { errorMessage: suspendError })}
          />
        )}
      </div>
    </section>
  );
}
