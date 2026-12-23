import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { platformKeys } from '@/api/query-keys';

const count = z.number().int().nonnegative();
const org = { id: z.string(), name: z.string() };

export const platformStatsSchema = z.object({
  orgsByStatus: z.object({ pending: count, active: count, rejected: count, suspended: count }),
  /** Días UTC, con ceros. */
  responsesPerDay: z.array(z.object({ date: z.iso.date(), count })),
  inactiveOrgs: z.array(z.object({ ...org, lastResponseAt: z.string().nullable() })),
  /** `ratio` puede pasar de 1. */
  nearLimit: z.array(
    z.object({ ...org, used: count, limit: z.number().int().positive(), ratio: z.number() }),
  ),
});

export type PlatformStats = z.infer<typeof platformStatsSchema>;

export const platformStatsOptions = () =>
  queryOptions({
    queryKey: platformKeys.stats(),
    queryFn: ({ signal }) =>
      apiRequest(endpoints.platformStats, { signal, schema: platformStatsSchema }),
  });
