import { ConditionBuilder, type ConditionMemory } from '@/components/conditions';
import type { Condition, FieldDef } from '@/lib/form-schema';
import type { ConditionKind } from '../editor-state';
import { CONDITION_TITLES } from '../problems';

export interface ConditionProps {
  /** Lo escrito a medias de cada condición de esta pregunta. */
  memory: Partial<Record<ConditionKind, ConditionMemory>>;
  onCondition: (kind: ConditionKind, value: Condition | undefined) => void;
  onMemory: (kind: ConditionKind, memory: ConditionMemory | undefined) => void;
}

/** Las preguntas anteriores, con las opciones tal como se guardan. */
function eligible(fields: readonly FieldDef[], fieldKey: string): FieldDef[] {
  const index = fields.findIndex((field) => field.fieldKey === fieldKey);
  return fields.slice(0, Math.max(index, 0)).map((field) => {
    const label = field.label.trim() || 'Sin texto';
    if (field.type === 'number' || field.type === 'scale') {
      const next = { ...field, label };
      // Un límite a medio escribir no sirve como ayuda.
      if (next.type === 'number' && Number.isNaN(next.min)) delete next.min;
      if (next.type === 'number' && Number.isNaN(next.max)) delete next.max;
      return next;
    }
    if (!('options' in field)) return { ...field, label };
    const options = [...new Set(field.options.map((option) => option.trim()).filter(Boolean))];
    return { ...field, label, options };
  });
}

export function ConditionSection({
  uid,
  field,
  fields,
  readOnly,
  memory,
  onCondition,
  onMemory,
}: ConditionProps & {
  uid: string;
  field: FieldDef;
  fields: readonly FieldDef[];
  readOnly: boolean;
}) {
  const previous = eligible(fields, field.fieldKey);
  return (
    <div className="flex min-w-0 flex-col gap-4 border-t pt-4">
      {(['visibleIf', 'requiredIf'] as const).map((kind) => (
        <div key={`${uid}-${kind}`} className="flex min-w-0 flex-col gap-1">
          <ConditionBuilder
            legend={CONDITION_TITLES[kind]}
            fields={previous}
            value={field[kind]}
            disabled={readOnly}
            memory={memory[kind]}
            onMemoryChange={(next) => onMemory(kind, next)}
            onChange={(value) => onCondition(kind, value)}
          />
          {kind === 'requiredIf' && field.required && !readOnly && (
            <p className="text-sm text-muted-foreground">
              No hace falta: la pregunta ya es obligatoria siempre.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
