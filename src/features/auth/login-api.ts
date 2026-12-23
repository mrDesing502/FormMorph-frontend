import { z } from 'zod';
import { apiRequest } from '@/api/client';
import { endpoints } from '@/api/endpoints';
import { ApiError } from '@/api/errors';

const tokenSchema = z.object({ token: z.string().min(1) });

const orgChoicesSchema = z.object({
  orgs: z.array(z.object({ id: z.string().min(1), name: z.string() })).min(1),
});

export type OrgChoice = z.infer<typeof orgChoicesSchema>['orgs'][number];

export interface Credentials {
  email: string;
  password: string;
}

export function loginOrg(body: Credentials & { orgId?: string | undefined }) {
  return apiRequest(endpoints.orgLogin, { body, schema: tokenSchema });
}

export function loginPlatform(body: Credentials & { totp?: string | undefined }) {
  return apiRequest(endpoints.platformLogin, { body, schema: tokenSchema });
}

/** Organizaciones de un `ORG_REQUIRED`; `undefined` si el error es otro o `details` no cumple. */
export function orgChoices(error: unknown): OrgChoice[] | undefined {
  if (!(error instanceof ApiError) || error.code !== 'ORG_REQUIRED') return;
  return orgChoicesSchema.safeParse(error.details).data?.orgs;
}

/* Campos comunes a los dos formularios. */
export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Escribe tu correo.')
  .pipe(z.email('Escribe un correo válido.').max(254, 'Escribe un correo válido.'));

export const passwordSchema = z
  .string()
  .min(1, 'Escribe tu contraseña.')
  .max(200, 'La contraseña es demasiado larga.');
