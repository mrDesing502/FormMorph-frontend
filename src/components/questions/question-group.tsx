import type { ReactNode } from 'react';
import { FieldError } from '@/components/ui/field';
import type { FieldDef } from '@/lib/form-schema';
import { QuestionLabel, SensitiveNote } from './question-text';

/** `fieldset` común de las preguntas con varios controles. */
export function QuestionGroup({
  field,
  required,
  disabled,
  error,
  id,
  hint,
  children,
}: {
  field: FieldDef;
  required: boolean;
  disabled: boolean;
  error: string | undefined;
  id: string;
  hint?: string;
  children: ReactNode;
}) {
  const errorId = `${id}-error`;
  const notesId = `${id}-ayuda`;
  const hasNotes = Boolean(hint) || field.sensitive;
  const describedBy =
    [error && errorId, hasNotes && notesId].filter(Boolean).join(' ') || undefined;

  return (
    <fieldset disabled={disabled} aria-describedby={describedBy} className="@container min-w-0">
      <legend className="mb-1 text-sm font-semibold">
        <QuestionLabel field={field} required={required} />
      </legend>
      <div className="flex flex-col gap-2">
        {children}
        {hasNotes && (
          <div id={notesId} className="flex flex-col gap-1 text-sm text-muted-foreground">
            {hint && <p>{hint}</p>}
            {field.sensitive && <SensitiveNote />}
          </div>
        )}
        {error && <FieldError id={errorId}>{error}</FieldError>}
      </div>
    </fieldset>
  );
}
