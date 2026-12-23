import type { AnswerError } from '@/lib/answers';
import type { FieldDef, FieldType } from '@/lib/form-schema';

export type AnswerErrorCode = AnswerError['code'];

export type QuestionFieldProps = {
  field: FieldDef;
  value: unknown;
  /** `undefined` cuando la respuesta queda vacía. */
  onChange: (value: unknown) => void;
  error?: AnswerErrorCode;
  /** Por defecto `field.required`; pásalo para reflejar `requiredIf`. */
  required?: boolean;
  disabled?: boolean;
  /** Va en el primer control enfocable: sirve para llevar el foco al error. */
  id?: string;
  /** `lg` para el formulario público, con una sola pregunta en pantalla. */
  size?: 'lg';
};

/** Lo que recibe cada control, ya resuelto por `QuestionField`. */
export type ControlProps<Type extends FieldType> = {
  field: Extract<FieldDef, { type: Type }>;
  value: unknown;
  onChange: (value: unknown) => void;
  error: string | undefined;
  required: boolean;
  disabled: boolean;
  id: string;
};
