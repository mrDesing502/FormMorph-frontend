/** Plantillas globales: las leen las organizaciones y las administra la plataforma. */
import { z } from 'zod';
import { fieldDefSchema, settingsSchema } from '@/lib/form-schema';

export const templateSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  industry: z.string(),
  description: z.string().optional(),
  fields: z.array(fieldDefSchema),
  settings: settingsSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Template = z.infer<typeof templateSchema>;
