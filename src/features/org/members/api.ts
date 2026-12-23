import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { cursorQueryOptions } from '@/api/query-client';
import { memberKeys } from '@/api/query-keys';

const memberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  role: z.enum(['owner', 'editor', 'viewer']),
  createdAt: z.string(),
});

const inviteSchema = z.object({ url: z.string().min(1), expiresAt: z.string() });

export type Member = z.infer<typeof memberSchema>;
export type Invite = z.infer<typeof inviteSchema>;
export type InviteRole = 'editor' | 'viewer';

export const membersListOptions = () =>
  cursorQueryOptions({
    queryKey: memberKeys.list(),
    endpoint: endpoints.listMembers,
    item: memberSchema,
  });

/** El link es un secreto de un solo uso: se pide directo, sin pasar por ninguna caché. */
export const createInvite = (role: InviteRole) =>
  apiRequest(endpoints.inviteMember, { body: { role }, schema: inviteSchema });

export const removeMember = (userId: string) =>
  apiRequest(endpoints.removeMember, { params: { userId } });

/** Quita la fila de inmediato y vuelve a pedir la lista. */
export function forgetMember(client: QueryClient, userId: string): void {
  client.setQueryData<InfiniteData<{ items: Member[]; nextCursor: string | null }>>(
    memberKeys.list(),
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({
          ...page,
          items: page.items.filter((member) => member.userId !== userId),
        })),
      },
  );
  void client.invalidateQueries({ queryKey: memberKeys.list() });
}
