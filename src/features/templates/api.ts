import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { cursorQueryOptions } from '@/api/query-client';
import { formKeys, templateKeys } from '@/api/query-keys';
import { fieldDefSchema, settingsSchema } from '@/lib/form-schema';

export { templateKeys };

export const templateSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  industry: z.string(),
  description: z.string().optional(),
  fields: z.array(fieldDefSchema),
  settings: settingsSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

// Del formulario creado solo hace falta saber cuál abrir.
const clonedFormSchema = z.object({ id: z.string().min(1), title: z.string() });

export type Template = z.infer<typeof templateSchema>;
export type ClonedForm = z.infer<typeof clonedFormSchema>;

export const templatesListOptions = (industry?: string) =>
  cursorQueryOptions({
    queryKey: templateKeys.list(industry),
    endpoint: endpoints.listTemplates,
    item: templateSchema,
    query: { industry },
  });

export function cloneTemplate(id: string) {
  return apiRequest(endpoints.cloneTemplate, { params: { id }, schema: clonedFormSchema });
}

export function useCloneTemplate() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: cloneTemplate,
    onSuccess: () => client.invalidateQueries({ queryKey: formKeys.list() }),
  });
}
