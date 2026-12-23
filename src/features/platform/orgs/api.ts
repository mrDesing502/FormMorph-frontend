import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError } from '@/api/errors';
import { cursorQueryOptions } from '@/api/query-client';
import { platformKeys } from '@/api/query-keys';

export const ORG_STATUSES = ['pending', 'active', 'rejected', 'suspended'] as const;
export type OrgStatus = (typeof ORG_STATUSES)[number];

const orgSchema = z.object({
  id: z.string(),
  orgName: z.string(),
  industry: z.string(),
  contactName: z.string(),
  contactEmail: z.string(),
  contactPhone: z.string(),
  status: z.enum(ORG_STATUSES),
  limits: z.object({ maxForms: z.number(), maxResponsesPerMonth: z.number() }),
  createdAt: z.string(),
  rejectionReason: z.string().optional(),
});

export type Org = z.infer<typeof orgSchema>;
export type OrgLimits = Org['limits'];
type OrgPages = InfiniteData<{ items: Org[]; nextCursor: string | null }>;

const ownerLinkSchema = z.object({ ownerInviteUrl: z.string().min(1) });

export const orgsListOptions = (status: OrgStatus | undefined) =>
  cursorQueryOptions({
    queryKey: platformKeys.orgList(status),
    endpoint: endpoints.listOrgs,
    item: orgSchema,
    query: { status },
  });

/* El link del owner es un secreto de un solo uso: estas dos no pasan por ninguna caché. */
export const approveOrg = (id: string) =>
  apiRequest(endpoints.approveOrg, { params: { id }, schema: ownerLinkSchema });

export const createOwnerInvite = (id: string) =>
  apiRequest(endpoints.createOwnerInvite, { params: { id }, schema: ownerLinkSchema });

export const rejectOrg = (id: string, reason: string) =>
  apiRequest(endpoints.rejectOrg, { params: { id }, body: { reason }, schema: orgSchema });

export const suspendOrg = (id: string) =>
  apiRequest(endpoints.suspendOrg, { params: { id }, schema: orgSchema });

export const reactivateOrg = (id: string) =>
  apiRequest(endpoints.reactivateOrg, { params: { id }, schema: orgSchema });

export const updateOrgLimits = (id: string, limits: Partial<OrgLimits>) =>
  apiRequest(endpoints.updateOrgLimits, { params: { id }, body: limits, schema: orgSchema });

export const errorCode = (error: unknown) => (error instanceof ApiError ? error.code : undefined);

/** Sin respuesta, con 5xx o ilegible: no se sabe si el cambio se hizo. */
export const isUnknownOutcome = (error: unknown) =>
  !(error instanceof ApiError) || error.status >= 500;

export function refreshOrgs(client: QueryClient): void {
  void client.invalidateQueries({ queryKey: platformKeys.orgs() });
  void client.invalidateQueries({ queryKey: platformKeys.stats() });
}

/** Pinta el cambio en las listas ya cargadas y vuelve a pedirlas. */
export function applyOrg(client: QueryClient, org: Org): void {
  client.setQueriesData<OrgPages>(
    { queryKey: platformKeys.orgs() },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.map((item) => (item.id === org.id ? org : item)),
        })),
      },
  );
  refreshOrgs(client);
}
