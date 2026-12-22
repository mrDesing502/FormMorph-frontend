import { CONTROL_CLASS } from '@/components/ui/control-class';
import { Field } from '@/components/ui/field';
import { useFieldControl } from '@/components/ui/field-context';
import { QuestionGroup } from './question-group';
import { QuestionLabel, SensitiveNote } from './question-text';
import { RadioSet } from './radio-set';
import type { ControlProps } from './types';

/** Con más valores que estos, los botones no caben: se usa un menú nativo. */
const MAX_CHIPS = 11;

type SelectProps = {
  numbers: readonly number[];
  value: unknown;
  onChange: (value: unknown) => void;
  name: string;
  required: boolean;
  disabled: boolean;
};

function NumberSelect({ numbers, value, onChange, required, ...props }: SelectProps) {
  return (
    <select
      {...props}
      {...useFieldControl()}
      aria-required={required || undefined}
      className={CONTROL_CLASS}
      value={typeof value === 'number' ? String(value) : ''}
      onChange={(event) =>
        onChange(event.target.value === '' ? undefined : Number(event.target.value))
      }
    >
      <option value="">Elige un número</option>
      {numbers.map((number) => (
        <option key={number} value={number}>
          {number}
        </option>
      ))}
    </select>
  );
}

export function ScaleQuestion({ value, onChange, ...props }: ControlProps<'scale' | 'nps'>) {
  const { field, required, disabled, error, id } = props;
  const [min, max] = field.type === 'nps' ? [0, 10] : [field.min, field.max];
  const length = Number.isInteger(max - min) && max > min ? max - min + 1 : 0;
  const numbers = Array.from({ length }, (_, index) => min + index);
  const hint =
    field.type === 'nps' ? '0 es «nada probable» y 10 es «muy probable».' : `De ${min} a ${max}.`;

  if (length > MAX_CHIPS) {
    return (
      <Field
        id={id}
        error={error}
        label={<QuestionLabel field={field} required={required} />}
        help={
          <span className="flex flex-col gap-1">
            <span>{hint}</span>
            {field.sensitive && <SensitiveNote />}
          </span>
        }
      >
        <NumberSelect
          numbers={numbers}
          value={value}
          onChange={onChange}
          name={field.fieldKey}
          required={required}
          disabled={disabled}
        />
      </Field>
    );
  }

  return (
    <QuestionGroup {...props} hint={length > 0 ? hint : 'Falta definir un rango válido.'}>
      <RadioSet
        id={id}
        look="chips"
        options={numbers.map((number) => ({ value: number, label: String(number) }))}
        value={value}
        onChange={onChange}
        clearable={!required}
        invalid={Boolean(error)}
      />
    </QuestionGroup>
  );
}
