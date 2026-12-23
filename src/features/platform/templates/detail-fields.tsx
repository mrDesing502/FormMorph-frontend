import { useInfiniteQuery } from '@tanstack/react-query';
import { useId } from 'react';
import { TextareaField, TextField } from '@/components/ui/text-field';
import { templateListOptions } from './data';
import { DETAIL_IDS, type TemplateForm } from './use-template-form';

/** Industrias de las plantillas ya cargadas: la API no las lista. */
function useIndustries(): string[] {
  const { data } = useInfiniteQuery(templateListOptions());
  const loaded = data?.pages.flatMap((page) => page.items) ?? [];
  return [...new Set(loaded.map((item) => item.industry))].sort((a, b) => a.localeCompare(b, 'es'));
}

export function DetailFields({ form }: { form: TemplateForm }) {
  const { details, errors, setDetail } = form;
  const industries = useIndustries();
  const listId = useId();

  const bind = (name: keyof typeof DETAIL_IDS) => ({
    id: DETAIL_IDS[name],
    value: details[name],
    ...(errors[name] !== undefined && { error: errors[name] }),
    onChange: (event: { target: { value: string } }) => setDetail(name, event.target.value),
  });

  return (
    <section
      aria-label="Datos de la plantilla"
      className="elevation-rest flex min-w-0 flex-col gap-4 rounded-card border bg-card p-4"
    >
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <TextField label="Título" autoComplete="off" {...bind('title')} />
        <TextField
          label="Industria"
          help="Escríbela igual que en las demás: el filtro distingue mayúsculas y tildes."
          autoComplete="off"
          list={listId}
          {...bind('industry')}
        />
        <datalist id={listId}>
          {industries.map((industry) => (
            <option key={industry} value={industry} />
          ))}
        </datalist>
      </div>
      <TextareaField label="Descripción (opcional)" rows={3} {...bind('description')} />
      <TextareaField
        label="Texto de consentimiento (opcional)"
        help="Se muestra antes de enviar las respuestas."
        rows={3}
        {...bind('consentText')}
      />
    </section>
  );
}
