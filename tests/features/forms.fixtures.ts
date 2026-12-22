import type { FormDetail, VersionDetail } from '@/features/forms/api';
import type { Template } from '@/features/templates/api';
import { draftSchema, type Draft } from '@/lib/form-schema';

/** Un borrador válido con los 11 tipos de campo. */
export const allTypesDraft = (): Draft =>
  draftSchema.parse({
    fields: [
      { fieldKey: 'nombre', type: 'short_text', label: 'Nombre', required: true },
      { fieldKey: 'comentario', type: 'long_text', label: 'Comentario' },
      { fieldKey: 'correo', type: 'email', label: 'Correo', sensitive: true },
      { fieldKey: 'telefono', type: 'phone', label: 'Teléfono', sensitive: true },
      { fieldKey: 'fecha', type: 'date', label: 'Fecha de visita' },
      { fieldKey: 'resuelto', type: 'yes_no', label: '¿Se resolvió?' },
      { fieldKey: 'recomienda', type: 'nps', label: '¿Nos recomiendas?' },
      { fieldKey: 'canal', type: 'single_choice', label: 'Canal', options: ['Web', 'Local'] },
      { fieldKey: 'motivos', type: 'multi_choice', label: 'Motivos', options: ['Precio', 'Trato'] },
      { fieldKey: 'visitas', type: 'number', label: 'Visitas', min: 0, max: 100 },
      {
        fieldKey: 'atencion',
        type: 'scale',
        label: 'Atención',
        min: 1,
        max: 5,
        visibleIf: { fieldKey: 'resuelto', op: 'eq', value: true },
      },
    ],
    settings: { consentText: 'Acepto el uso de mis datos.' },
  });

const DATE = '2026-01-15T10:00:00.000Z';

export function makeForm(overrides: Partial<FormDetail> = {}): FormDetail {
  return {
    id: 'a'.repeat(24),
    title: 'Encuesta de satisfacción',
    slug: 'Ab3dE6gH9k',
    status: 'draft',
    currentVersion: 0,
    anonymous: false,
    closesAt: null,
    maxResponses: null,
    createdAt: DATE,
    updatedAt: DATE,
    draft: allTypesDraft(),
    ...overrides,
  };
}

export function makeVersion(overrides: Partial<VersionDetail> = {}): VersionDetail {
  const { fields, settings } = allTypesDraft();
  return {
    id: 'b'.repeat(24),
    version: 1,
    publishedAt: DATE,
    publishedBy: 'c'.repeat(24),
    fields,
    jsonSchema: { type: 'object' },
    settings,
    ...overrides,
  };
}

export function makeTemplate(overrides: Partial<Template> = {}): Template {
  const { fields, settings } = allTypesDraft();
  return {
    id: 'd'.repeat(24),
    title: 'Satisfacción de pacientes',
    industry: 'Salud',
    description: 'Mide la atención recibida.',
    fields,
    settings,
    createdAt: DATE,
    updatedAt: DATE,
    ...overrides,
  };
}
