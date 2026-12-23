import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { statsKeys } from '@/api/query-keys';
import type { Condition } from '@/lib/form-schema';
import { fieldStatSchema, formStatsSchema, type Granularity } from '@/lib/stats';

/** Largo máximo del segmento (ya en JSON) que acepta la query de estadísticas. */
export const MAX_SEGMENT_QUERY = 4000;

export interface StatsParams {
  version?: number;
  /** ISO 8601 con zona. */
  from?: string;
  to?: string;
  granularity?: Granularity;
  segment?: Condition;
}

export const versionComparisonSchema = z.object({
  fieldKey: z.string(),
  versions: z.array(
    z.object({
      version: z.number().int().positive(),
      total: z.number().int().nonnegative(),
      stat: fieldStatSchema.nullable(),
      suppressed: z.literal(true).optional(),
    }),
  ),
});

export type VersionComparison = z.infer<typeof versionComparisonSchema>;

export const statsOptions = (formId: string, params: StatsParams = {}) =>
  queryOptions({
    queryKey: statsKeys.summary(formId, params),
    queryFn: ({ signal }) => {
      const { segment, ...query } = params;
      return apiRequest(endpoints.getStats, {
        params: { id: formId },
        query: { ...query, segment: segment && JSON.stringify(segment) },
        signal,
        schema: formStatsSchema,
      });
    },
  });

/** La API acepta de 1 a 10 versiones: sin ninguna la consulta no sale. */
export const compareOptions = (formId: string, fieldKey: string, versions: number[]) =>
  queryOptions({
    queryKey: statsKeys.compare(formId, fieldKey, versions),
    queryFn: ({ signal }) =>
      apiRequest(endpoints.compareStats, {
        params: { id: formId },
        query: { fieldKey, versions: versions.join(',') },
        signal,
        schema: versionComparisonSchema,
      }),
    enabled: versions.length >= 1 && versions.length <= 10,
  });
