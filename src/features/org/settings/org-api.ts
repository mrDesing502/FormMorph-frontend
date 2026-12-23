import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { orgKeys } from '@/api/query-keys';

const retentionDays = z.number().int().nullable();

const orgSchema = z.object({
  id: z.string(),
  orgName: z.string(),
  industry: z.string(),
  limits: z.object({ maxForms: z.number(), maxResponsesPerMonth: z.number() }),
  retentionDays,
});

export type Org = z.infer<typeof orgSchema>;

export const orgOptions = queryOptions({
  queryKey: orgKeys.detail(),
  queryFn: ({ signal }) => apiRequest(endpoints.getOrg, { signal, schema: orgSchema }),
});

export function useSaveRetention() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (days: number | null) =>
      apiRequest(endpoints.updateOrgSettings, {
        body: { retentionDays: days },
        schema: z.object({ retentionDays }),
      }),
    onSuccess: async (saved) => {
      // Una lectura en curso traería el plazo anterior.
      await client.cancelQueries({ queryKey: orgKeys.detail() });
      client.setQueryData<Org>(orgKeys.detail(), (org) => org && { ...org, ...saved });
    },
  });
}
