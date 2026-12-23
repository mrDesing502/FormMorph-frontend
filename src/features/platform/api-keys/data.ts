import { useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { ApiError, errorMessage } from "@/api/errors";
import { cursorQueryOptions } from "@/api/query-client";
import { platformKeys } from "@/api/query-keys";
import {
  apiKeySchema,
  createdKeySchema,
  type NewKey,
} from "@/components/api-keys/schema";

export const platformApiKeysOptions = cursorQueryOptions({
  queryKey: platformKeys.apiKeys(),
  endpoint: endpoints.listPlatformApiKeys,
  item: apiKeySchema,
});

export function usePlatformApiKeyActions() {
  const client = useQueryClient();
  const refresh = () =>
    client.invalidateQueries({ queryKey: platformKeys.apiKeys() });

  return {
    // Sin `useMutation`: la respuesta trae la clave y no debe quedar en ninguna caché.
    async create(body: NewKey) {
      try {
        return await apiRequest(endpoints.createPlatformApiKey, {
          body,
          schema: createdKeySchema,
        });
      } finally {
        // También si falla: pudo crearse sin que llegara la respuesta.
        void refresh();
      }
    },
    async revoke(id: string) {
      try {
        await apiRequest(endpoints.revokePlatformApiKey, { params: { id } });
      } catch (error) {
        // Si ya no existe, no queda nada que revocar.
        if (!(error instanceof ApiError && error.code === "NOT_FOUND"))
          throw error;
      }
      void refresh();
    },
  };
}

export function describeCreateError(error: unknown, name: string): string {
  if (error instanceof ApiError && error.status < 500)
    return errorMessage(error);
  return `No supimos si la clave «${name}» se creó. Cierra esta ventana y revisa la lista: si aparece, revócala (nadie llegó a verla) y crea otra.`;
}
