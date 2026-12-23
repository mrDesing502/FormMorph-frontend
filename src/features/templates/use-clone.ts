import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { useNavigate } from 'react-router';
import { templateKeys, useCloneTemplate } from './api';
import { isGone } from './clone-error';

export type CloneState = {
  /** Plantilla que se está clonando (o ya clonada, mientras abre el editor). */
  pendingId: string | undefined;
  failedId: string | undefined;
  error: Error | null;
  start: (id: string) => void;
};

/**
 * Se llama desde la página, no desde la tarjeta ni el diálogo: si la lista cambia y ellos se
 * desmontan, la navegación al editor no se pierde.
 */
export function useClone(): CloneState {
  const navigate = useNavigate();
  const client = useQueryClient();
  const clone = useCloneTemplate();
  // `isPending` llega un instante tarde para un doble clic.
  const busy = useRef(false);

  function start(id: string) {
    if (busy.current) return;
    busy.current = true;
    clone.mutate(id, {
      onSuccess: (form) => void navigate(`/app/formularios/${encodeURIComponent(form.id)}/editar`),
      onError: (error) => {
        busy.current = false;
        if (isGone(error)) void client.invalidateQueries({ queryKey: templateKeys.all });
      },
    });
  }

  return {
    pendingId: clone.isPending || clone.isSuccess ? clone.variables : undefined,
    failedId: clone.isError ? clone.variables : undefined,
    error: clone.error,
    start,
  };
}
