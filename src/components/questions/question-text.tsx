import { Lock } from 'lucide-react';
import type { FieldDef } from '@/lib/form-schema';

/** Texto de la pregunta con la marca de obligatoria escrita, no solo en color. */
export function QuestionLabel({ field, required }: { field: FieldDef; required: boolean }) {
  return (
    <span data-question className="wrap-anywhere">
      {field.label.trim() || 'Pregunta sin texto'}
      {required && ' '}
      {required && <span data-required className="font-normal text-muted-foreground">(obligatoria)</span>}
    </span>
  );
}

export function SensitiveNote() {
  return (
    <span className="flex items-start gap-2">
      <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      Este dato se guarda protegido.
    </span>
  );
}
