import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { cursorQueryOptions, MAX_PAGE_SIZE, pageSchema } from '@/api/query-client';
import { platformKeys } from '@/api/query-keys';
import { templateSchema, type Template } from '@/api/templates';
import type { TemplateBody } from './schema';

export const templateListOptions = (industry?: string) =>
  cursorQueryOptions({
    queryKey: platformKeys.templateList(industry),
    endpoint: endpoints.listPlatformTemplates,
    item: templateSchema,
    query: { industry },
    limit: MAX_PAGE_SIZE,
  });

const readPage = (cursor?: string, signal?: AbortSignal) =>
  apiRequest(endpoints.listPlatformTemplates, {
    query: { limit: MAX_PAGE_SIZE, cursor },
    schema: pageSchema(templateSchema),
    ...(signal && { signal }),
  });

/** La API no tiene lectura por id: se recorre la lista hasta hallarla. */
async function findTemplate(id: string, signal: AbortSignal): Promise<Template | null> {
  let cursor: string | undefined;
  do {
    const page = await readPage(cursor, signal);
    const found = page.items.find((item) => item.id === id);
    if (found) return found;
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return null;
}

/** Sin caché: el editor siempre abre con lo recién leído. */
export const templateOptions = (id: string) => ({
  queryKey: [...platformKeys.templates(), 'one', id] as const,
  queryFn: ({ signal }: { signal: AbortSignal }) => findTemplate(id, signal),
  gcTime: 0,
  staleTime: Infinity,
});

const keysOf = ({ fields }: Pick<TemplateBody, 'fields'>) =>
  fields.map((field) => field.fieldKey).join();

/**
 * Busca lo que se envió. La lista va de la más nueva a la más antigua: sale en la primera página.
 * El título no basta, porque puede repetirse; los identificadores de las preguntas, casi nunca.
 */
export async function findCreated(sent: TemplateBody): Promise<Template | null> {
  const page = await readPage();
  return (
    page.items.find((item) => item.title === sent.title && keysOf(item) === keysOf(sent)) ?? null
  );
}

export const isGone = (error: unknown) => error instanceof ApiError && error.code === 'NOT_FOUND';

/** Sin respuesta clara del servidor no se sabe si el cambio se hizo. */
export const isUnknownOutcome = (error: unknown) =>
  !(error instanceof ApiError) || error.status >= 500;

export function useTemplateActions() {
  const client = useQueryClient();
  // Solo las claves de plataforma: las de organización son de otra sesión.
  const refresh = () => void client.invalidateQueries({ queryKey: platformKeys.templates() });

  const create = useMutation({
    mutationFn: (body: TemplateBody) =>
      apiRequest(endpoints.createTemplate, { body, schema: templateSchema }),
    // También si falla: pudo crearse sin que llegara la respuesta.
    onSettled: refresh,
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: string; body: TemplateBody }) =>
      apiRequest(endpoints.updateTemplate, { params: { id }, body, schema: templateSchema }),
    onSettled: refresh,
  });
  const remove = useMutation({
    async mutationFn(id: string) {
      try {
        await apiRequest(endpoints.deleteTemplate, { params: { id } });
      } catch (error) {
        // Si ya no existe, no queda nada que borrar.
        if (!isGone(error)) throw error;
      }
    },
    onSettled: refresh,
  });

  return { create, update, remove };
}
