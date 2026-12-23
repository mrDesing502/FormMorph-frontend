/** Lecturas de formularios que comparten varias features. Las mutaciones viven en `features/forms`. */
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { cursorQueryOptions } from '@/api/query-client';
import { formKeys } from '@/api/query-keys';
import { draftSchema, fieldDefSchema, settingsSchema } from '@/lib/form-schema';

export const formStatusSchema = z.enum(['draft', 'published', 'archived']);

export const formSummarySchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  slug: z.string(),
  status: formStatusSchema,
  currentVersion: z.number().int().nonnegative(),
  anonymous: z.boolean(),
  closesAt: z.string().nullable(),
  maxResponses: z.number().int().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const formDetailSchema = formSummarySchema.extend({ draft: draftSchema });

export const versionSummarySchema = z.object({
  id: z.string().min(1),
  version: z.number().int().positive(),
  publishedAt: z.string(),
  publishedBy: z.string(),
});

export const versionDetailSchema = versionSummarySchema.extend({
  fields: z.array(fieldDefSchema),
  jsonSchema: z.record(z.string(), z.unknown()),
  settings: settingsSchema,
});

export type FormStatus = z.infer<typeof formStatusSchema>;
export type FormSummary = z.infer<typeof formSummarySchema>;
export type FormDetail = z.infer<typeof formDetailSchema>;
export type VersionSummary = z.infer<typeof versionSummarySchema>;
export type VersionDetail = z.infer<typeof versionDetailSchema>;

export const formsListOptions = () =>
  cursorQueryOptions({
    queryKey: formKeys.list(),
    endpoint: endpoints.listForms,
    item: formSummarySchema,
  });

export const formOptions = (id: string) =>
  queryOptions({
    queryKey: formKeys.detail(id),
    queryFn: ({ signal }) =>
      apiRequest(endpoints.getForm, { params: { id }, signal, schema: formDetailSchema }),
  });

export const versionsOptions = (id: string) =>
  cursorQueryOptions({
    queryKey: formKeys.versions(id),
    endpoint: endpoints.listVersions,
    params: { id },
    item: versionSummarySchema,
  });

/** Una versión publicada no cambia nunca. */
export const versionOptions = (id: string, version: number) =>
  queryOptions({
    queryKey: formKeys.version(id, version),
    queryFn: ({ signal }) =>
      apiRequest(endpoints.getVersion, {
        params: { id, v: version },
        signal,
        schema: versionDetailSchema,
      }),
    staleTime: Infinity,
  });
