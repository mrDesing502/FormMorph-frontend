import { useId } from 'react';
import { ChoiceQuestion } from './choice-question';
import { answerErrorMessage } from './messages';
import { MultiQuestion } from './multi-question';
import { NumberQuestion } from './number-question';
import { ScaleQuestion } from './scale-question';
import { TextQuestion } from './text-question';
import type { QuestionFieldProps } from './types';

// Texto de la pregunta a 28 px en móvil y 36 px en escritorio.
const LARGE =
  '[&_[data-question]]:mb-3 [&_[data-question]]:block [&_[data-question]]:font-display [&_[data-question]]:text-2xl md:[&_[data-question]]:text-3xl [&_[data-required]]:font-sans [&_[data-required]]:text-base';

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
  size,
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

  const control = renderControl();
  return size === 'lg' ? <div className={LARGE}>{control}</div> : control;

  function renderControl() {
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
}
