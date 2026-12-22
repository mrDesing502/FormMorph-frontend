import { QuestionGroup } from './question-group';
import { RadioSet } from './radio-set';
import type { ControlProps } from './types';

const YES_NO = [
  { value: true, label: 'Sí' },
  { value: false, label: 'No' },
];

export function ChoiceQuestion({
  value,
  onChange,
  ...props
}: ControlProps<'yes_no' | 'single_choice'>) {
  const { field, required, error, id } = props;
  const options =
    field.type === 'yes_no' ? YES_NO : field.options.map((text) => ({ value: text, label: text }));

  return (
    <QuestionGroup {...props}>
      <RadioSet
        id={id}
        look="list"
        options={options}
        value={value}
        onChange={onChange}
        clearable={!required}
        invalid={Boolean(error)}
      />
    </QuestionGroup>
  );
}
