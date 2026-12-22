import type { ComponentProps } from 'react';
import { TextareaField, TextField } from '@/components/ui/text-field';
import { QuestionLabel, SensitiveNote } from './question-text';
import type { ControlProps } from './types';

type TextType = 'short_text' | 'long_text' | 'email' | 'phone' | 'date';

const INPUT: Record<Exclude<TextType, 'long_text'>, ComponentProps<'input'>> = {
  short_text: { type: 'text' },
  email: { type: 'email', inputMode: 'email', autoComplete: 'email', spellCheck: false },
  phone: { type: 'tel', inputMode: 'tel', autoComplete: 'tel' },
  date: { type: 'date' },
};

export function TextQuestion({
  field,
  value,
  onChange,
  error,
  required,
  disabled,
  id,
}: ControlProps<TextType>) {
  const shared = {
    id,
    error,
    label: <QuestionLabel field={field} required={required} />,
    help: field.sensitive ? <SensitiveNote /> : undefined,
  };
  const control = {
    name: field.fieldKey,
    disabled,
    'aria-required': required || undefined,
    value: typeof value === 'string' ? value : '',
    onChange: (event: { target: { value: string } }) => onChange(event.target.value || undefined),
  };

  if (field.type === 'long_text') return <TextareaField {...shared} {...control} />;
  return <TextField {...INPUT[field.type]} {...shared} {...control} />;
}
