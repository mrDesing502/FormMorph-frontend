import { useId } from 'react';
import { ChoiceQuestion } from './choice-question';
import { answerErrorMessage } from './messages';
import { MultiQuestion } from './multi-question';
import { NumberQuestion } from './number-question';
import { ScaleQuestion } from './scale-question';
import { TextQuestion } from './text-question';
import type { QuestionFieldProps } from './types';

/**
 * El único renderizador de preguntas (editor, vista previa, plantillas y `/f/:slug`).
 * Controlado y sin API, router ni panel: debe seguir siendo ligero.
 */
export function QuestionField({
  field,
  value,
  onChange,
  error,
  required = field.required,
  disabled = false,
  id,
}: QuestionFieldProps) {
  const generated = useId();
  const props = {
    value,
    onChange,
    required,
    disabled,
    id: id ?? generated,
    error: error && answerErrorMessage(field, error),
  };

  switch (field.type) {
    case 'short_text':
    case 'long_text':
    case 'email':
    case 'phone':
    case 'date':
      return <TextQuestion {...props} field={field} />;
    case 'number':
      return <NumberQuestion {...props} field={field} />;
    case 'yes_no':
    case 'single_choice':
      return <ChoiceQuestion {...props} field={field} />;
    case 'multi_choice':
      return <MultiQuestion {...props} field={field} />;
    case 'scale':
    case 'nps':
      return <ScaleQuestion {...props} field={field} />;
  }
}
