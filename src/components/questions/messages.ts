/** Mensajes de error en español según el tipo y el rango de la pregunta. */
import type { FieldDef, FieldType } from '@/lib/form-schema';
import type { AnswerErrorCode } from './types';

const REQUIRED: Record<FieldType, string> = {
  short_text: 'Escribe tu respuesta.',
  long_text: 'Escribe tu respuesta.',
  email: 'Escribe tu correo.',
  phone: 'Escribe tu teléfono.',
  date: 'Elige una fecha.',
  yes_no: 'Elige sí o no.',
  single_choice: 'Elige una opción.',
  multi_choice: 'Elige al menos una opción.',
  number: 'Escribe un número.',
  scale: 'Elige un número.',
  nps: 'Elige un número.',
};

function invalidMessage(field: FieldDef): string {
  switch (field.type) {
    case 'email':
      return 'Escribe un correo válido, como nombre@ejemplo.com.';
    case 'date':
      return 'Elige una fecha válida.';
    case 'nps':
      return 'Elige un número entero del 0 al 10.';
    case 'scale':
      return `Elige un número entero entre ${field.min} y ${field.max}.`;
    case 'number': {
      const { min, max } = field;
      if (min !== undefined && max !== undefined) return `Escribe un número entre ${min} y ${max}.`;
      if (min !== undefined) return `Escribe un número igual o mayor que ${min}.`;
      if (max !== undefined) return `Escribe un número igual o menor que ${max}.`;
      return 'Escribe un número, como 12 o 3.5.';
    }
    default:
      return 'Revisa tu respuesta.';
  }
}

export function answerErrorMessage(field: FieldDef, code: AnswerErrorCode): string {
  return code === 'REQUIRED' ? REQUIRED[field.type] : invalidMessage(field);
}
