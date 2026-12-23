/** Qué preguntas se ven y cuáles respuestas cuentan. La usan la vista previa y el formulario público. */
import { visibleFields, type Answers } from '@/lib/answers';
import { evaluate, isEmpty } from '@/lib/conditions';
import type { FieldDef, FieldType } from '@/lib/form-schema';

export type StoredAnswers = Record<string, { type: FieldType; value: unknown }>;

function fit(field: FieldDef, value: unknown): unknown {
  switch (field.type) {
    case 'single_choice':
      return typeof value === 'string' && field.options.includes(value) ? value : undefined;
    case 'multi_choice':
      return Array.isArray(value)
        ? value.filter((item) => typeof item === 'string' && field.options.includes(item))
        : undefined;
    case 'scale':
      return typeof value === 'number' && value >= field.min && value <= field.max
        ? value
        : undefined;
    default:
      return value;
  }
}

/** Descarta lo que dejó de encajar al editar: campo borrado, otro tipo u opción quitada. */
export function usableAnswers(fields: readonly FieldDef[], stored: StoredAnswers): Answers {
  return Object.fromEntries(
    fields.flatMap((field) => {
      const entry = Object.hasOwn(stored, field.fieldKey) ? stored[field.fieldKey] : undefined;
      if (entry?.type !== field.type) return [];
      const value = fit(field, entry.value);
      return isEmpty(value) ? [] : [[field.fieldKey, value]];
    }),
  );
}

/** Preguntas visibles y si cada una es obligatoria ahora (`required` o `requiredIf`). */
export function visibleQuestions(fields: readonly FieldDef[], answers: Answers) {
  const accepted: Answers = {};
  return visibleFields(fields, answers).map((field) => {
    const { fieldKey, requiredIf } = field;
    const required = field.required || Boolean(requiredIf && evaluate(requiredIf, accepted));
    // Solo cuentan las respuestas visibles anteriores, como en el backend.
    if (Object.hasOwn(answers, fieldKey)) accepted[fieldKey] = answers[fieldKey];
    return { field, required };
  });
}
