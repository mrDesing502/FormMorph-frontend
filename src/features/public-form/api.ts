import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { shouldRetry } from '@/api/query-client';
import type { Answers } from '@/lib/answers';
import { fieldDefSchema } from '@/lib/form-schema';

const publicFormSchema = z.object({
  title: z.string(),
  version: z.number().int().positive(),
  fields: z.array(fieldDefSchema),
  /** Solo viene si algún campo es sensible. */
  consentText: z.string().nullable().optional(),
});

export type PublicForm = z.infer<typeof publicFormSchema>;

/** El formulario no cambia mientras alguien responde. */
export const publicFormQuery = (slug: string) =>
  queryOptions({
    queryKey: ['public-form', slug],
    queryFn: ({ signal }) =>
      apiRequest(endpoints.getPublicForm, {
        params: { slug },
        signal,
        schema: publicFormSchema,
      }),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // `boot` lo pide antes de montar: si ya falló, no se repite solo (queda «Reintentar»).
    retryOnMount: false,
    // Sin conexión se muestra el error: en pausa quedaría el esqueleto para siempre.
    networkMode: 'always',
    retry: (count, error) => navigator.onLine && shouldRetry(count, error),
  });

export type ResponseBody = {
  version: number;
  answers: Answers;
  consent?: { given: boolean; marketing: boolean };
  website?: string;
};

const createdSchema = z.object({ id: z.string() });

export const submitResponse = (slug: string, body: ResponseBody) =>
  apiRequest(endpoints.submitResponse, { params: { slug }, body, schema: createdSchema });
