import { useState } from 'react';
import { TextField } from '@/components/ui/text-field';
import { QuestionLabel, SensitiveNote } from './question-text';
import type { ControlProps } from './types';

const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/**
 * Vacío → `undefined`. Lo que no es un número viaja como texto (nunca `NaN`): así la validación
 * lo marca como inválido en vez de darlo por vacío.
 */
function parse(text: string): number | string | undefined {
  const clean = text.trim();
  if (clean === '') return undefined;
  const number = Number(clean);
  return NUMBER.test(clean) && Number.isFinite(number) ? number : clean;
}

const format = (value: unknown) =>
  typeof value === 'number' || typeof value === 'string' ? String(value) : '';

function rangeHint(min: number | undefined, max: number | undefined) {
  if (min !== undefined && max !== undefined) return `De ${min} a ${max}.`;
  if (min !== undefined) return `Mínimo ${min}.`;
  if (max !== undefined) return `Máximo ${max}.`;
  return undefined;
}

export function NumberQuestion({
  field,
  value,
  onChange,
  error,
  required,
  disabled,
  id,
}: ControlProps<'number'>) {
  // Es de texto, no `type="number"`: el navegador borraría lo tecleado a medias («-», «1.»).
  const [draft, setDraft] = useState(() => ({ text: format(value), value }));
  if (!Object.is(draft.value, value)) setDraft({ text: format(value), value });

  const hint = rangeHint(field.min, field.max);
  return (
    <TextField
      id={id}
      error={error}
      label={<QuestionLabel field={field} required={required} />}
      help={
        (hint || field.sensitive) && (
          <span className="flex flex-col gap-1">
            {hint && <span>{hint}</span>}
            {field.sensitive && <SensitiveNote />}
          </span>
        )
      }
      name={field.fieldKey}
      type="text"
      // El teclado decimal de iOS no tiene el signo menos.
      inputMode={field.min !== undefined && field.min >= 0 ? 'decimal' : 'text'}
      autoComplete="off"
      disabled={disabled}
      aria-required={required || undefined}
      value={draft.text}
      onChange={(event) => {
        const text = event.target.value;
        const next = parse(text);
        setDraft({ text, value: next });
        onChange(next);
      }}
    />
  );
}
