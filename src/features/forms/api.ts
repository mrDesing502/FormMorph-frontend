import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { formDetailSchema, type FormDetail } from '@/api/forms';
import { formKeys } from '@/api/query-keys';
import type { Draft } from '@/lib/form-schema';

export { formKeys };
export {
  formDetailSchema,
  formOptions,
  formsListOptions,
  formStatusSchema,
  formSummarySchema,
  versionDetailSchema,
  versionOptions,
  versionsOptions,
  versionSummarySchema,
  type FormDetail,
  type FormStatus,
  type FormSummary,
  type VersionDetail,
  type VersionSummary,
} from '@/api/forms';

const publishResultSchema = z.object({ version: z.number().int().positive() });

export interface CreateFormInput {
  title: string;
  anonymous?: boolean;
}

export interface UpdateFormInput {
  title?: string;
  anonymous?: boolean;
  /** ISO 8601 con zona; `null` quita el cierre. */
  closesAt?: string | null;
  maxResponses?: number | null;
}

export function createForm(body: CreateFormInput) {
  return apiRequest(endpoints.createForm, { body, schema: formDetailSchema });
}

export function saveDraft(id: string, { fields, settings }: Draft) {
  // Solo estas dos claves: el backend rechaza cualquier otra.
  return apiRequest(endpoints.saveDraft, {
    params: { id },
    body: { fields, settings },
    schema: formDetailSchema,
  });
}

export function updateForm(id: string, body: UpdateFormInput) {
  return apiRequest(endpoints.updateForm, { params: { id }, body, schema: formDetailSchema });
}

export function publishForm(id: string) {
  return apiRequest(endpoints.publishForm, { params: { id }, schema: publishResultSchema });
}

export function archiveForm(id: string) {
  return apiRequest(endpoints.archiveForm, { params: { id }, schema: formDetailSchema });
}

const invalidateLists = (client: QueryClient) =>
  client.invalidateQueries({ queryKey: formKeys.list() });

/** La respuesta trae el formulario completo: reemplaza el detalle en caché. */
async function storeForm(client: QueryClient, form: FormDetail) {
  // Una lectura en curso podría pisarlo con datos viejos.
  await client.cancelQueries({ queryKey: formKeys.detail(form.id) });
  client.setQueryData(formKeys.detail(form.id), form);
  await invalidateLists(client);
}

/** Las escrituras de un mismo formulario van en fila: una respuesta vieja no pisa a una nueva. */
const writeScope = (id: string) => ({ id: `form-${id}` });

export function useCreateForm() {
  const client = useQueryClient();
  return useMutation({ mutationFn: createForm, onSuccess: (form) => storeForm(client, form) });
}

export function useSaveDraft(id: string) {
  const client = useQueryClient();
  return useMutation({
    scope: writeScope(id),
    mutationFn: (draft: Draft) => saveDraft(id, draft),
    onSuccess: (form) => storeForm(client, form),
  });
}

export function useUpdateForm(id: string) {
  const client = useQueryClient();
  return useMutation({
    scope: writeScope(id),
    mutationFn: (input: UpdateFormInput) => updateForm(id, input),
    onSuccess: (form) => storeForm(client, form),
    // Un conflicto o un archivado ajeno: hay que ver el estado real.
    onError: () => client.invalidateQueries({ queryKey: formKeys.detail(id) }),
  });
}

export function usePublishForm(id: string) {
  const client = useQueryClient();
  return useMutation({
    scope: writeScope(id),
    mutationFn: () => publishForm(id),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: formKeys.detail(id) }),
        client.invalidateQueries({ queryKey: formKeys.versions(id) }),
        invalidateLists(client),
      ]),
  });
}

export function useArchiveForm(id: string) {
  const client = useQueryClient();
  return useMutation({
    scope: writeScope(id),
    mutationFn: () => archiveForm(id),
    onSuccess: (form) => storeForm(client, form),
    onError: () => client.invalidateQueries({ queryKey: formKeys.detail(id) }),
  });
}
