import { z } from 'zod';

/** Vale para las claves de organización y las de plataforma. */
export const apiKeySchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  prefix: z.string(),
  scopes: z.array(z.string()),
  createdBy: z.string(),
  createdAt: z.string(),
  lastUsedAt: z.string().nullable(),
  revokedAt: z.string().nullable(),
});

/** La clave en claro solo llega aquí: no guardar esta respuesta en ninguna caché. */
export const createdKeySchema = z.object({ key: z.string().min(1), name: z.string() });

export type ApiKey = z.infer<typeof apiKeySchema>;
export type CreatedKey = z.infer<typeof createdKeySchema>;
export type NewKey = { name: string; scopes: string[] };
export type ScopeOption = { value: string; label: string; help: string };
