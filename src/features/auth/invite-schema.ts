import { z } from 'zod';

/** Replica `acceptInviteSchema` de `modules/auth/schemas.ts` del backend. */
export const inviteAcceptSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Escribe tu nombre (mínimo 2 letras).')
    .max(120, 'Usa 120 caracteres o menos.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Escribe un correo válido.').max(254, 'Usa 254 caracteres o menos.')),
  password: z
    .string()
    .min(12, 'La contraseña necesita al menos 12 caracteres.')
    .max(200, 'Usa 200 caracteres o menos.'),
});

export type InviteValues = z.input<typeof inviteAcceptSchema>;
export type InviteData = z.output<typeof inviteAcceptSchema>;
export type InviteField = keyof InviteValues;

export const inviteSchema = z.object({
  orgName: z.string(),
  role: z.enum(['owner', 'editor', 'viewer']),
  expiresAt: z.iso.datetime(),
});

export type Invite = z.infer<typeof inviteSchema>;

export const inviteAcceptedSchema = z.object({ userId: z.string() });
