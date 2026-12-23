import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { cursorQueryOptions } from '@/api/query-client';
import { segmentKeys } from '@/api/query-keys';
import { conditionSchema, type Condition } from '@/lib/form-schema';
import { formStatsSchema } from '@/lib/stats';

export const segmentSchema = z.object({
  id: z.string().min(1),
  formId: z.string().min(1),
  name: z.string(),
  segment: conditionSchema,
  createdAt: z.string(),
});

export const segmentPreviewSchema = z.object({
  count: z.number().int().nonnegative(),
  stats: formStatsSchema,
});

export type Segment = z.infer<typeof segmentSchema>;
export type SegmentPreview = z.infer<typeof segmentPreviewSchema>;

export interface CreateSegmentInput {
  formId: string;
  name: string;
  segment: Condition;
}

export const segmentsListOptions = (formId?: string) =>
  cursorQueryOptions({
    queryKey: segmentKeys.list(formId),
    endpoint: endpoints.listSegments,
    query: { formId },
    item: segmentSchema,
  });

/** Es un POST pero solo lee: se trata como consulta. */
export const previewSegmentOptions = (formId: string, condition: Condition, version?: number) =>
  queryOptions({
    queryKey: segmentKeys.preview(formId, condition, version),
    queryFn: ({ signal }) =>
      apiRequest(endpoints.previewSegment, {
        params: { id: formId },
        body: { segment: condition, version },
        signal,
        schema: segmentPreviewSchema,
      }),
  });

export function createSegment(body: CreateSegmentInput) {
  return apiRequest(endpoints.createSegment, { body, schema: segmentSchema });
}

export function useCreateSegment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: createSegment,
    onSuccess: () => client.invalidateQueries({ queryKey: segmentKeys.lists() }),
  });
}
