import { z } from 'zod';

/** Replica `orgRequestSchema` de `modules/orgs/schemas.ts` del backend. */
const text = (max: number, message: string) =>
  z.string().trim().min(2, message).max(max, `Usa ${max} caracteres o menos.`);

export const orgRequestSchema = z.object({
  orgName: text(120, 'Escribe el nombre de la organización (mínimo 2 letras).'),
  industry: text(80, 'Escribe el rubro (mínimo 2 letras).'),
  contactName: text(120, 'Escribe tu nombre (mínimo 2 letras).'),
  contactEmail: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Escribe un correo válido.').max(254, 'Usa 254 caracteres o menos.')),
  contactPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ().-]{7,20}$/, 'Escribe un teléfono válido, por ejemplo +502 5555 1234.'),
});

export type OrgRequestValues = z.input<typeof orgRequestSchema>;
export type OrgRequestData = z.output<typeof orgRequestSchema>;
export type OrgRequestField = keyof OrgRequestValues;

export const orgRequestResponseSchema = z.object({ id: z.string(), status: z.literal('pending') });
