import { useEffect, useId, useState } from 'react';
import type { AnswerErrorCode } from '@/components/questions';
import { validateAnswers } from '@/lib/answers';
import type { FieldDef } from '@/lib/form-schema';
import { usableAnswers, visibleQuestions, type StoredAnswers } from '@/lib/visible-questions';

type Check = {
  /** Las preguntas que se probaron: si cambian, el «todo bien» deja de valer. */
  tested: string;
  errors: Record<string, AnswerErrorCode>;
};

export function usePreview(fields: readonly FieldDef[]) {
  const prefix = useId();
  const [stored, setStored] = useState<StoredAnswers>({});
  const [check, setCheck] = useState<Check | null>(null);
  const [focus, setFocus] = useState<{ fieldKey: string } | null>(null);
  const [round, setRound] = useState(0);

  const answers = usableAnswers(fields, stored);
  const questions = visibleQuestions(fields, answers);
  const controlId = (fieldKey: string) => `${prefix}-${fieldKey}`;
  const errorCount = questions.filter(({ field }) => check?.errors[field.fieldKey]).length;
  const passed =
    check !== null &&
    Object.keys(check.errors).length === 0 &&
    check.tested === JSON.stringify(fields);

  // Después de pintar el error, para que se lea junto al control.
  useEffect(() => {
    if (focus) document.getElementById(`${prefix}-${focus.fieldKey}`)?.focus();
  }, [focus, prefix]);

  function setAnswer(field: FieldDef, value: unknown) {
    const { fieldKey, type } = field;
    setStored((current) => ({ ...current, [fieldKey]: { type, value } }));
    setCheck((current) => {
      if (!current) return null;
      const errors = Object.fromEntries(
        Object.entries(current.errors).filter(([key]) => key !== fieldKey),
      );
      // Sin errores pendientes hay que volver a probar: nada se da por válido solo.
      return Object.keys(errors).length > 0 ? { ...current, errors } : null;
    });
  }

  function test() {
    const result = validateAnswers(fields, answers);
    const errors = result.ok ? [] : result.errors;
    setCheck({
      tested: JSON.stringify(fields),
      errors: Object.fromEntries(errors.map(({ fieldKey, code }) => [fieldKey, code])),
    });
    if (errors[0]) setFocus({ fieldKey: errors[0].fieldKey });
  }

  function reset() {
    setStored({});
    setCheck(null);
    setFocus(null);
    // Remonta los controles: una fecha a medias solo vive en el navegador.
    setRound((current) => current + 1);
  }

  return {
    answers,
    questions,
    errors: check?.errors ?? {},
    errorCount,
    passed,
    round,
    controlId,
    setAnswer,
    test,
    reset,
  };
}
