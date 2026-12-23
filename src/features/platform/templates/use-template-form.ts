import { useRef, useState } from 'react';
import type { Template } from '@/api/templates';
import { useFormEditor } from '@/components/form-editor';
import { detailsOf, detailsSchema, toBody, type DetailName, type TemplateBody } from './schema';

export const DETAIL_IDS: Record<DetailName, string> = {
  title: 'plantilla-titulo',
  industry: 'plantilla-industria',
  description: 'plantilla-descripcion',
  consentText: 'plantilla-consentimiento',
};
export const QUESTIONS_ID = 'plantilla-preguntas';

export interface SummaryItem {
  key: string;
  message: string;
  focus: () => void;
}

function focusElement(element: HTMLElement | null) {
  element?.focus();
  element?.scrollIntoView?.({ block: 'center' });
}

/** Datos y preguntas de una plantilla, con un solo envío. */
export function useTemplateForm(
  /** Solo cuenta al montar. */
  template: Template | undefined,
  /** `true` si quedó guardada. */
  onSave: (body: TemplateBody) => Promise<boolean>,
) {
  const [details, setDetails] = useState(() => detailsOf(template));
  const editor = useFormEditor({ fields: template?.fields ?? [], settings: {} });
  const { fields } = editor.draft;
  const snapshot = JSON.stringify([details, fields]);
  const [saved, setSaved] = useState(snapshot);
  const [submitCount, setSubmitCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);

  const parsed = detailsSchema.safeParse(details);
  const errors: Partial<Record<DetailName, string>> = {};
  if (submitCount > 0) {
    for (const issue of parsed.error?.issues ?? []) {
      errors[issue.path[0] as DetailName] ??= issue.message;
    }
  }

  const summary: SummaryItem[] = [];
  if (submitCount > 0) {
    for (const [name, message] of Object.entries(errors) as [DetailName, string][]) {
      const id = DETAIL_IDS[name];
      summary.push({ key: id, message, focus: () => focusElement(document.getElementById(id)) });
    }
    if (fields.length === 0) {
      summary.push({
        key: QUESTIONS_ID,
        message: 'Agrega al menos una pregunta.',
        focus: () => focusElement(document.getElementById(QUESTIONS_ID)),
      });
    }
    editor.problems.forEach(({ fieldKey, message }, index) => {
      const number = fields.findIndex((field) => field.fieldKey === fieldKey) + 1;
      const uid = editor.state.uids.get(fieldKey) ?? fieldKey;
      summary.push({
        key: `${uid}-${index}`,
        message: `Pregunta ${number}: ${message}`,
        focus() {
          editor.dispatch({ type: 'select', fieldKey });
          focusElement(
            document.querySelector<HTMLElement>(`[data-uid="${uid}"] [data-action="select"]`),
          );
        },
      });
    });
  }

  async function submit() {
    if (busy.current) return;
    setSubmitCount((count) => count + 1);
    if (!parsed.success || !editor.body || editor.body.fields.length === 0) return;
    busy.current = true;
    setSaving(true);
    try {
      if (await onSave(toBody(parsed.data, editor.body.fields))) setSaved(snapshot);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return {
    editor,
    details,
    setDetail: (name: DetailName, value: string) =>
      setDetails((current) => ({ ...current, [name]: value })),
    errors,
    summary,
    submitCount,
    saving,
    submit,
    /** Incluye las condiciones a medias, que aún no están en las preguntas. */
    dirty: snapshot !== saved || editor.memory.unfinished.length > 0,
  };
}

export type TemplateForm = ReturnType<typeof useTemplateForm>;
