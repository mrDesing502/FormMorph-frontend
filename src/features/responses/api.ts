/**
 * Lecturas de respuestas. Revelar datos sensibles NO pasa por aquí ni por TanStack Query:
 * ver `detail/use-reveal.ts`.
 */
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest, type Query } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import { cursorQueryOptions } from "@/api/query-client";
import { responseKeys } from "@/api/query-keys";

const consentSchema = z.object({
  given: z.boolean(),
  text: z.string().nullable(),
  version: z.number().int(),
  timestamp: z.string(),
  marketing: z.boolean(),
});

/** `z.object` descarta `sensitive`: aunque llegara, no entra en la caché. */
export const responseSchema = z.object({
  id: z.string().min(1),
  formId: z.string().min(1),
  version: z.number().int().positive(),
  answers: z.record(z.string(), z.unknown()),
  consent: consentSchema.nullable(),
  possibleDuplicate: z.boolean(),
  submittedAt: z.string(),
});

export const revealedSchema = z.object({
  id: z.string().min(1),
  sensitive: z.record(z.string(), z.unknown()),
});

export type FormResponse = z.infer<typeof responseSchema>;
export type Consent = z.infer<typeof consentSchema>;

export const responsesListOptions = (formId: string, filters: Query) =>
  cursorQueryOptions({
    queryKey: responseKeys.list(formId, filters),
    endpoint: endpoints.listResponses,
    params: { id: formId },
    query: filters,
    item: responseSchema,
  });

export const responseOptions = (id: string) =>
  queryOptions({
    queryKey: responseKeys.detail(id),
    queryFn: ({ signal }) =>
      apiRequest(endpoints.getResponse, {
        params: { id },
        signal,
        schema: responseSchema,
      }),
  });
