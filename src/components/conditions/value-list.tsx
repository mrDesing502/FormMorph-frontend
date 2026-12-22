/** Varios valores para `in`: casillas si las respuestas son cerradas; si no, una lista. */
import { Plus, X } from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { CheckboxField } from '@/components/ui/checkbox-field';
import { FieldError } from '@/components/ui/field';
import { MAX_CONDITION_IN_VALUES, type ConditionScalar, type FieldDef } from '@/lib/form-schema';
import { newItem, type DraftItem } from './condition-draft';
import { ValueInput } from './value-inputs';

interface Props {
  field: FieldDef;
  items: DraftItem[];
  onChange: (items: DraftItem[]) => void;
  error?: string | undefined;
}

function Checks({ field, items, onChange, error }: Props) {
  const errorId = useId();
  const known: ConditionScalar[] =
    field.type === 'yes_no' ? [true, false] : 'options' in field ? [...new Set(field.options)] : [];
  const extra = items.flatMap(({ value }) =>
    value !== undefined && !known.includes(value) ? [value] : [],
  );

  return (
    <fieldset className="min-w-0" aria-describedby={error ? errorId : undefined}>
      <legend className="text-sm font-semibold">Valores</legend>
      {[...known, ...new Set(extra)].map((option) => {
        const text = typeof option === 'boolean' ? (option ? 'Sí' : 'No') : String(option);
        return (
          <CheckboxField
            key={`${typeof option}-${option}`}
            label={
              <span className="min-w-0 wrap-anywhere">
                {known.includes(option) ? text : `${text} (ya no existe)`}
              </span>
            }
            checked={items.some((item) => item.value === option)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...items, newItem(option)]
                  : items.filter((item) => item.value !== option),
              )
            }
          />
        );
      })}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </fieldset>
  );
}

export function ValueList(props: Props) {
  const { field, items, onChange, error } = props;
  if (field.type === 'yes_no' || 'options' in field) return <Checks {...props} />;
  const full = items.length >= MAX_CONDITION_IN_VALUES;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {items.map((item, index) => (
        <div key={item.id} className="flex min-w-0 items-start gap-2">
          <div className="min-w-0 flex-1">
            <ValueInput
              field={field}
              label={`Valor ${index + 1}`}
              error={error}
              value={item.value}
              onChange={(value) =>
                onChange(items.map((other) => (other.id === item.id ? { ...item, value } : other)))
              }
            />
          </div>
          {items.length > 1 && (
            <Button
              size="icon"
              variant="ghost"
              className="mt-6"
              aria-label={`Quitar valor ${index + 1}`}
              onClick={(event) => {
                // El botón desaparece: el foco pasa a «Añadir valor».
                const list = event.currentTarget.parentElement?.parentElement;
                list?.querySelector<HTMLElement>('[data-add-value]')?.focus();
                onChange(items.filter((other) => other.id !== item.id));
              }}
            >
              <X aria-hidden="true" className="size-5" />
            </Button>
          )}
        </div>
      ))}
      <Button
        data-add-value
        variant="ghost"
        size="sm"
        className="self-start"
        disabled={full}
        onClick={() => onChange([...items, newItem()])}
      >
        <Plus aria-hidden="true" className="size-4" />
        Añadir valor
      </Button>
      {full && (
        <p className="text-sm text-muted-foreground">
          Llegaste al máximo de {MAX_CONDITION_IN_VALUES} valores.
        </p>
      )}
    </div>
  );
}
