/** Controles para un solo valor, según el tipo de la pregunta. */
import { useState } from 'react';
import { SelectField } from '@/components/ui/select-field';
import { TextField } from '@/components/ui/text-field';
import { MAX_TEXT, type ConditionScalar, type FieldDef } from '@/lib/form-schema';

interface Props {
  field: FieldDef;
  label: string;
  value: ConditionScalar | undefined;
  error?: string | undefined;
  onChange: (value: ConditionScalar | undefined) => void;
}

const NUMBER = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

/** Lo que no es un número viaja como texto (nunca `NaN`) y la regla queda marcada. */
function parseNumber(text: string): number | string | undefined {
  const clean = text.trim();
  if (clean === '') return undefined;
  const number = Number(clean);
  return NUMBER.test(clean) && Number.isFinite(number) ? number : clean;
}

function limits(field: FieldDef): { min?: number; max?: number } {
  if (field.type === 'nps') return { min: 0, max: 10 };
  return field.type === 'number' || field.type === 'scale' ? field : {};
}

function numberHelp(field: FieldDef, value: ConditionScalar | undefined) {
  const { min, max } = limits(field);
  let range: string | undefined;
  if (min !== undefined && max !== undefined) range = `La pregunta acepta de ${min} a ${max}.`;
  else if (min !== undefined) range = `La pregunta acepta desde ${min}.`;
  else if (max !== undefined) range = `La pregunta acepta hasta ${max}.`;
  const outside =
    typeof value === 'number' &&
    ((min !== undefined && value < min) || (max !== undefined && value > max));
  return outside ? `${range} Este número queda fuera.` : range;
}

function NumberInput({ field, label, value, error, onChange }: Props) {
  // De texto: con `type="number"` el navegador borraría «-» o «1.» a medio escribir.
  const format = (next: unknown) => (next === undefined ? '' : String(next));
  const [draft, setDraft] = useState(() => ({ text: format(value), value }));
  if (!Object.is(draft.value, value)) setDraft({ text: format(value), value });
  const { min } = limits(field);

  return (
    <TextField
      label={label}
      help={numberHelp(field, value)}
      {...(error && { error })}
      inputMode={min !== undefined && min >= 0 ? 'decimal' : 'text'}
      autoComplete="off"
      value={draft.text}
      onChange={(event) => {
        const next = parseNumber(event.target.value);
        setDraft({ text: event.target.value, value: next });
        onChange(next);
      }}
    />
  );
}

function ChoiceInput({ field, label, value, error, onChange }: Props) {
  const known: ConditionScalar[] =
    field.type === 'yes_no' ? [true, false] : 'options' in field ? [...new Set(field.options)] : [];
  const missing = value !== undefined && !known.includes(value);
  const all = missing ? [...known, value] : known;
  const text = (item: ConditionScalar) => (typeof item === 'boolean' ? (item ? 'Sí' : 'No') : item);

  return (
    <SelectField
      label={label}
      {...(error && { error })}
      // Por índice: Radix no admite valores vacíos y aquí hay booleanos.
      value={value === undefined ? '' : String(all.indexOf(value))}
      onValueChange={(index) => {
        if (index !== '') onChange(all[Number(index)]);
      }}
      options={all.map((item, index) => ({
        value: String(index),
        label:
          missing && index === known.length ? `${text(item)} (ya no existe)` : String(text(item)),
        disabled: missing && index === known.length,
      }))}
    />
  );
}

export function ValueInput(props: Props) {
  const { field, label, value, error, onChange } = props;
  switch (field.type) {
    case 'yes_no':
    case 'single_choice':
    case 'multi_choice':
      return <ChoiceInput {...props} />;
    case 'number':
    case 'scale':
    case 'nps':
      return <NumberInput {...props} />;
    default:
      return (
        <TextField
          label={label}
          {...(error && { error })}
          type={field.type === 'date' ? 'date' : 'text'}
          maxLength={MAX_TEXT}
          autoComplete="off"
          value={typeof value === 'string' ? value : ''}
          onChange={(event) => onChange(event.target.value || undefined)}
        />
      );
  }
}
