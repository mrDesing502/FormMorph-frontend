import { useState } from 'react';
import { submitErrorMessage } from '@/lib/form-errors';
import { errorCode, isUnknownOutcome, type Org } from './api';

/** Envío de un cambio desde un diálogo. Un error deja el diálogo (y lo escrito) como estaba. */
export function useOrgChange({
  onChanged,
  onStale,
  onUnknown,
}: {
  onChanged: (org: Org) => void;
  onStale: (error: unknown) => void;
  onUnknown: () => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  async function send(request: () => Promise<Org>) {
    setPending(true);
    setError(undefined);
    try {
      onChanged(await request());
    } catch (cause) {
      const code = errorCode(cause);
      if (code === 'INVALID_ORG_STATUS' || code === 'NOT_FOUND') return onStale(cause);
      if (isUnknownOutcome(cause)) {
        onUnknown();
        setError(
          'No sabemos si el cambio se guardó. Actualizamos la lista: revisa antes de repetirlo.',
        );
      } else setError(submitErrorMessage(cause));
    } finally {
      setPending(false);
    }
  }

  return { pending, error, send };
}
