import { useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError, errorMessage } from '@/api/errors';
import { cursorQueryOptions } from '@/api/query-client';
import { apiKeyKeys } from '@/api/query-keys';
import { apiKeySchema, createdKeySchema, type NewKey } from '@/components/api-keys/schema';

export const apiKeysOptions = cursorQueryOptions({
  queryKey: apiKeyKeys.list(),
  endpoint: endpoints.listApiKeys,
  item: apiKeySchema,
});

export function useApiKeyActions() {
  const client = useQueryClient();
  const refresh = () => client.invalidateQueries({ queryKey: apiKeyKeys.all });

  return {
    // Sin `useMutation`: la respuesta trae la clave y no debe quedar en ninguna caché.
    async create(body: NewKey) {
      try {
        return await apiRequest(endpoints.createApiKey, { body, schema: createdKeySchema });
      } finally {
        // También si falla: pudo crearse sin que llegara la respuesta.
        void refresh();
      }
    },
    async revoke(id: string) {
      try {
        await apiRequest(endpoints.revokeApiKey, { params: { id } });
      } catch (error) {
        // Si ya no existe, no queda nada que revocar.
        if (!(error instanceof ApiError && error.code === 'NOT_FOUND')) throw error;
      }
      void refresh();
    },
  };
}

export function describeCreateError(error: unknown, name: string): string {
  if (error instanceof ApiError && error.status < 500) {
    if (error.code === 'LIMIT_REACHED') {
      return 'Ya tienes 20 claves activas, que es el máximo. Revoca una que no uses para crear otra.';
    }
    return errorMessage(error);
  }
  return `No supimos si la clave «${name}» se creó. Cierra esta ventana y revisa la lista: si aparece, revócala (nadie llegó a verla) y crea otra.`;
}
