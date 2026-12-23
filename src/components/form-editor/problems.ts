/** Qué impide guardar, en palabras para la persona. */
import {
  draftSchema,
  MAX_LABEL,
  validateFields,
  type Draft,
  type FieldDef,
} from '@/lib/form-schema';
import type { ConditionKind } from './editor-state';
import { staleOptionUses } from './option-changes';

export const CONDITION_TITLES: Record<ConditionKind, string> = {
  visibleIf: 'Mostrar solo si…',
  requiredIf: 'Obligatoria si…',
};

/** Condición que la persona dejó a medias. */
export interface UnfinishedCondition {
  fieldKey: string;
  kind: ConditionKind;
}

export interface EditorProblem {
  fieldKey: string;
  code: 'DUPLICATE_FIELD_KEY' | 'INVALID_CONDITION' | 'INVALID_FIELD';
  /** Dato de la pregunta con el fallo: `label`, `options`, `min`… */
  path?: string;
  target?: string;
  message: string;
}

export interface DraftCheck {
  /** `null` si no se puede enviar. */
  body: Draft | null;
  problems: EditorProblem[];
}

const quote = (field: FieldDef) => `«${field.label.trim() || 'Sin texto'}»`;

function schemaMessage(path: string, field: FieldDef): string {
  if (path === 'label') {
    return field.label.trim()
      ? `El texto no puede pasar de ${MAX_LABEL} caracteres.`
      : 'Escribe el texto de la pregunta.';
  }
  if (path === 'options') return 'Revisa las opciones: no pueden estar vacías ni repetidas.';
  if (path === 'min' || path === 'max') return 'Revisa el mínimo y el máximo.';
  return 'Revisa los datos de esta pregunta.';
}

export function checkDraft(
  draft: Draft,
  unfinished: readonly UnfinishedCondition[] = [],
): DraftCheck {
  const parsed = draftSchema.safeParse(draft);
  const problems: EditorProblem[] = [];

  for (const issue of parsed.error?.issues ?? []) {
    const [root, index, key] = issue.path;
    const field = root === 'fields' && typeof index === 'number' ? draft.fields[index] : undefined;
    if (!field) continue;
    const path = typeof key === 'string' ? key : '';
    problems.push({
      fieldKey: field.fieldKey,
      code: 'INVALID_FIELD',
      path,
      message: schemaMessage(path, field),
    });
  }

  for (const problem of validateFields(draft.fields)) {
    const target = draft.fields.find((field) => field.fieldKey === problem.target);
    const message =
      problem.code === 'DUPLICATE_FIELD_KEY'
        ? 'Tiene el mismo identificador que otra pregunta.'
        : problem.reason === 'incompatible'
          ? `Su condición no encaja con el tipo de ${target ? quote(target) : 'otra pregunta'}.`
          : target
            ? `Su condición usa ${quote(target)}, que no está antes.`
            : 'Su condición usa una pregunta que ya no está.';
    problems.push({
      fieldKey: problem.fieldKey,
      code: problem.code,
      ...(problem.target !== undefined && { target: problem.target }),
      message,
    });
  }

  for (const { fieldKey, target } of staleOptionUses(draft.fields)) {
    problems.push({
      fieldKey,
      code: 'INVALID_CONDITION',
      target: target.fieldKey,
      message: `Su condición usa una opción de ${quote(target)} que ya no existe.`,
    });
  }

  for (const { fieldKey, kind } of unfinished) {
    problems.push({
      fieldKey,
      code: 'INVALID_CONDITION',
      path: kind,
      message: `La condición «${CONDITION_TITLES[kind]}» está a medias.`,
    });
  }

  const blocked = !parsed.success || problems.length > 0;
  return { body: blocked ? null : parsed.data, problems };
}
