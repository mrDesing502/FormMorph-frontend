import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { responseKeys, segmentKeys, statsKeys } from '@/api/query-keys';
import { submitErrorMessage } from '@/lib/form-errors';
import type { EraseKind } from './erase-model';

const resultSchema = z.object({ deleted: z.number().int().nonnegative() });

/** Sin `useMutation`: el dato personal no debe quedar en la caché de TanStack Query. */
export function useErase() {
  const client = useQueryClient();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string>();

  function dropCached() {
    for (const { all } of [responseKeys, statsKeys, segmentKeys]) {
      client.removeQueries({ queryKey: all });
    }
  }

  /** Devuelve cuántas se borraron, o `undefined` si no se pudo confirmar. */
  async function erase(kind: EraseKind, value: string): Promise<number | undefined> {
    setPending(true);
    setFailure(undefined);
    try {
      const { deleted } = await apiRequest(endpoints.eraseResponses, {
        body: { [kind]: value.trim() },
        schema: resultSchema,
      });
      dropCached();
      return deleted;
    } catch (error) {
      if (error instanceof ApiError && error.status < 500) {
        setFailure(submitErrorMessage(error));
      } else {
        // Pudo haberse borrado aunque no llegara la respuesta.
        dropCached();
        setFailure(
          'No sabemos si el borrado se completó. Revisa tu conexión y vuelve a intentarlo.',
        );
      }
      return undefined;
    } finally {
      setPending(false);
    }
  }

  return { erase, pending, failure, clearFailure: () => setFailure(undefined) };
}
