import { createContext, use } from 'react';

export type FieldState = {
  id: string;
  describedBy: string | undefined;
  invalid: boolean;
};

export const FieldContext = createContext<FieldState | null>(null);

/** Atributos que todo control dentro de <Field> debe llevar. */
export function useFieldControl() {
  const field = use(FieldContext);
  if (!field) throw new Error('El control debe ir dentro de <Field>.');
  return {
    id: field.id,
    'aria-describedby': field.describedBy,
    'aria-invalid': field.invalid || undefined,
  };
}
