import { useEffect, useId, useRef, useState } from 'react';
import type { AnswerErrorCode } from '@/components/questions';
import { validateAnswers, type AnswerError, type Answers } from '@/lib/answers';
import { isEmpty } from '@/lib/conditions';
import type { FieldDef } from '@/lib/form-schema';
import { visibleQuestions } from '@/lib/visible-questions';

/** `null` es el paso final de revisión. */
type Step = { key: string | null; direction: 'next' | 'back' | null };

/** Respuestas y paso actual, solo en memoria. En el historial va únicamente la posición. */
export function useFlow(fields: readonly FieldDef[]) {
  const prefix = useId();
  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState<Step>(() => ({
    key: fields[0]?.fieldKey ?? null,
    direction: null,
  }));
  const [error, setError] = useState<{ fieldKey: string; code: AnswerErrorCode } | null>(null);
  const [focusError, setFocusError] = useState<{ fieldKey: string } | null>(null);
  /** Errores marcados al enviar; cada uno se quita al cambiar esa respuesta. */
  const [flagged, setFlagged] = useState<Record<string, AnswerErrorCode>>({});
  const focused = useRef<object | null>(null);
  const done = useRef(false);
  /** Posición más alta agregada al historial desde que se abrió la página. */
  const top = useRef(0);

  const questions = visibleQuestions(fields, answers);
  const total = questions.length;
  const found = questions.findIndex(({ field }) => field.fieldKey === step.key);
  const index = step.key === null || found < 0 ? total : found;
  const current = questions[index];
  const result = validateAnswers(fields, answers);
  const controlId = (fieldKey: string) => `${prefix}-${fieldKey}`;

  const keyAt = (position: number) => questions[position]?.field.fieldKey ?? null;

  function show(position: number) {
    const key = keyAt(position);
    if (key !== step.key) setStep({ key, direction: position > index ? 'next' : 'back' });
  }

  function reject(failure: { fieldKey: string; code: AnswerErrorCode }) {
    setError(failure);
    setFocusError({ fieldKey: failure.fieldKey });
  }

  function next() {
    if (!current) return;
    const failure = result.ok
      ? undefined
      : result.errors.find(({ fieldKey }) => fieldKey === current.field.fieldKey);
    if (failure) return reject(failure);
    top.current = index + 1;
    window.history.pushState(index + 1, '');
    show(index + 1);
  }

  function back() {
    window.history.back();
  }

  /** Marca los errores y va a la primera pregunta. `false` si ninguna está a la vista. */
  function flag(failures: readonly AnswerError[]) {
    const codes = Object.fromEntries(failures.map(({ fieldKey, code }) => [fieldKey, code]));
    const target = questions.findIndex(({ field }) => Object.hasOwn(codes, field.fieldKey));
    const key = keyAt(target);
    if (key === null) return false;
    setFlagged(codes);
    setError(null);
    setFocusError({ fieldKey: key });
    const from = typeof window.history.state === 'number' ? window.history.state : index;
    if (target !== from) window.history.go(target - from);
    return true;
  }

  /** Ya no hay nada que responder: borra las respuestas y vuelve al inicio del historial. */
  function finish() {
    done.current = true;
    setAnswers({});
    setFlagged({});
    const position: unknown = window.history.state;
    if (typeof position === 'number' && position > 0) window.history.go(-position);
  }

  function setAnswer(fieldKey: string, value: unknown) {
    setAnswers((stored) => ({ ...stored, [fieldKey]: value }));
    setFlagged((codes) =>
      Object.fromEntries(Object.entries(codes).filter(([key]) => key !== fieldKey)),
    );
    setError((failure) => (failure?.fieldKey === fieldKey ? null : failure));
  }

  useEffect(() => {
    window.history.replaceState(0, '');
  }, []);

  // Sin dependencias: necesita las respuestas y el paso de este pintado.
  useEffect(() => {
    function move({ state }: PopStateEvent) {
      if (done.current) return;
      if (typeof state !== 'number' || !Number.isInteger(state) || state < 0) return;
      // Entradas de antes de recargar: se vuelve a la primera.
      if (state > top.current) return window.history.go(-state);

      let target = Math.min(state, total);
      // Adelantar por historial no salta una pregunta inválida.
      const failure = result.ok ? undefined : result.errors[0];
      if (failure && target > index) {
        const blocked = questions.findIndex(({ field }) => field.fieldKey === failure.fieldKey);
        if (target > blocked) {
          target = blocked;
          reject(failure);
        }
      }
      if (target !== state) window.history.go(target - state);
      show(target);
    }
    window.addEventListener('popstate', move);
    return () => window.removeEventListener('popstate', move);
  });

  // Espera a que la pregunta esté en pantalla y enfoca una sola vez.
  useEffect(() => {
    if (!focusError || focused.current === focusError || focusError.fieldKey !== step.key) return;
    focused.current = focusError;
    document.getElementById(`${prefix}-${focusError.fieldKey}`)?.focus();
  }, [focusError, step.key, prefix]);

  const unsent = Object.values(answers).some((value) => !isEmpty(value));
  useEffect(() => {
    if (!unsent) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [unsent]);

  return {
    answers,
    result,
    questions,
    current,
    index,
    total,
    stepKey: step.key,
    direction: step.direction,
    error:
      current &&
      (error?.fieldKey === current.field.fieldKey ? error.code : flagged[current.field.fieldKey]),
    controlId,
    setAnswer,
    next,
    back,
    flag,
    finish,
  };
}
