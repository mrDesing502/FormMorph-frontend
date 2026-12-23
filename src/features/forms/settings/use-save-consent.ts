import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { formDetailSchema, formKeys, saveDraft } from "@/features/forms/api";

/** Guarda el texto de consentimiento sobre las preguntas que el servidor tiene ahora. */
export function useSaveConsent(id: string) {
  const client = useQueryClient();
  return useMutation({
    // La misma fila que las demás escrituras del formulario.
    scope: { id: `form-${id}` },
    mutationFn: async (consentText: string) => {
      // Lectura directa, sin caché: no se deben pisar cambios hechos en el editor.
      const { draft } = await apiRequest(endpoints.getForm, {
        params: { id },
        schema: formDetailSchema,
      });
      const settings = { ...draft.settings, consentText };
      if (!consentText)
        delete (settings as { consentText?: string }).consentText;
      return saveDraft(id, { fields: draft.fields, settings });
    },
    onSuccess: async (form) => {
      await client.cancelQueries({ queryKey: formKeys.detail(id) });
      client.setQueryData(formKeys.detail(id), form);
      await client.invalidateQueries({ queryKey: formKeys.list() });
    },
  });
}
