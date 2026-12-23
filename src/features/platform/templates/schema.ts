/** Lo que se escribe sobre la plantilla y el cuerpo que se envía. */
import { z } from 'zod';
import type { Template } from '@/api/templates';
import { MAX_CONSENT, MAX_TITLE, type Draft } from '@/lib/form-schema';

const MAX_INDUSTRY = 80;
const MAX_DESCRIPTION = 2000;

export const detailsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Escribe el título.')
    .max(MAX_TITLE, `El título no puede pasar de ${MAX_TITLE} caracteres.`),
  industry: z
    .string()
    .trim()
    .min(2, 'Escribe la industria, con al menos 2 letras.')
    .max(MAX_INDUSTRY, `La industria no puede pasar de ${MAX_INDUSTRY} caracteres.`),
  description: z
    .string()
    .trim()
    .max(MAX_DESCRIPTION, `La descripción no puede pasar de ${MAX_DESCRIPTION} caracteres.`),
  consentText: z
    .string()
    .trim()
    .max(MAX_CONSENT, `El consentimiento no puede pasar de ${MAX_CONSENT} caracteres.`),
});

export type Details = z.infer<typeof detailsSchema>;
export type DetailName = keyof Details;
export type TemplateBody = Draft & { title: string; industry: string; description?: string };

export const detailsOf = (template?: Template): Details => ({
  title: template?.title ?? '',
  industry: template?.industry ?? '',
  description: template?.description ?? '',
  consentText: template?.settings.consentText ?? '',
});

/** Los textos vacíos no se envían: en PUT, omitir la descripción la borra. */
export function toBody(details: Details, fields: Draft['fields']): TemplateBody {
  const { title, industry, description, consentText } = details;
  return {
    title,
    industry,
    ...(description && { description }),
    fields,
    settings: consentText ? { consentText } : {},
  };
}
