import { CheckboxField } from '@/components/ui/checkbox-field';
import { QuestionGroup } from './question-group';
import type { ControlProps } from './types';

export function MultiQuestion({ value, onChange, ...props }: ControlProps<'multi_choice'>) {
  const { field, error, id } = props;
  const selected = new Set<unknown>(Array.isArray(value) ? value : []);

  function toggle(option: string, checked: boolean) {
    // En el orden de las opciones, sin repetidas ni valores que ya no existen.
    const next = [...new Set(field.options)].filter((item) =>
      item === option ? checked : selected.has(item),
    );
    onChange(next.length > 0 ? next : undefined);
  }

  return (
    <QuestionGroup {...props}>
      <div className="flex flex-col">
        {field.options.map((option, index) => (
          <CheckboxField
            key={index}
            id={index === 0 ? id : `${id}-${index}`}
            label={<span className="min-w-0 wrap-anywhere">{option}</span>}
            checked={selected.has(option)}
            onChange={(event) => toggle(option, event.target.checked)}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        ))}
      </div>
    </QuestionGroup>
  );
}
