import { ArrowRight } from 'lucide-react';
import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { EmptyState } from '@/components/empty-state';
import { QuestionField } from '@/components/questions';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import type { PublicForm } from './api';
import { FinalScreen } from './final-screen';
import { Progress } from './progress';
import { ReviewStep } from './review-step';
import { StepActions } from './step-actions';
import { useFlow } from './use-flow';
import { useSubmit } from './use-submit';

const ANIMATION = { next: 'animate-question-next', back: 'animate-question-back' };

export function Flow({ slug, form }: { slug: string; form: PublicForm }) {
  const flow = useFlow(form.fields);
  const { current, index, total, stepKey, direction } = flow;
  const panel = useRef<HTMLDivElement>(null);
  const submission = useSubmit(slug, form, flow);

  // Al cambiar de paso, el foco va a la pregunta nueva y el lector la anuncia.
  useEffect(() => {
    // Si ya se enfocó un control con error, se queda ahí.
    if (direction && !panel.current?.contains(document.activeElement)) panel.current?.focus();
  }, [stepKey, direction]);

  if (submission.end) {
    return <FinalScreen kind={submission.end} notSent={submission.end !== 'sent'} />;
  }

  if (form.fields.length === 0) {
    return (
      <EmptyState
        title="Este formulario no tiene preguntas"
        description="Pide a quien te lo compartió que lo revise."
      />
    );
  }

  const label = current
    ? `Pregunta ${index + 1} de ${total}: ${current.field.label}`
    : 'Listo para enviar';
  const onBack = index > 0 ? flow.back : undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    flow.next();
  }

  // El navegador no envía con Enter desde todos los controles. En texto largo es un salto de línea.
  function enter(event: KeyboardEvent<HTMLFormElement>) {
    const { target, key, repeat, nativeEvent } = event;
    if (key !== 'Enter' || nativeEvent.isComposing) return;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLButtonElement) return;
    event.preventDefault();
    if (!repeat) flow.next();
  }

  const content = (
    <div
      key={stepKey ?? ''}
      ref={panel}
      role="group"
      aria-label={label}
      tabIndex={-1}
      className={cn('flex flex-1 flex-col outline-none', direction && ANIMATION[direction])}
    >
      {current ? (
        <div className="my-auto py-6">
          <QuestionField
            size="lg"
            id={flow.controlId(current.field.fieldKey)}
            field={current.field}
            required={current.required}
            value={flow.answers[current.field.fieldKey]}
            error={flow.error}
            onChange={(value) => flow.setAnswer(current.field.fieldKey, value)}
          />
        </div>
      ) : (
        <ReviewStep consentText={form.consentText} submit={submission} onBack={flow.back} />
      )}
    </div>
  );

  return (
    <div className="flex flex-1 flex-col">
      <h1 className="mb-3 text-base wrap-anywhere">{form.title}</h1>
      <Progress index={index} total={total} />
      {current ? (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
        <form noValidate onSubmit={submit} onKeyDown={enter} className="flex flex-1 flex-col">
          {content}
          <StepActions onBack={onBack}>
            <Button type="submit" size="lg">
              Siguiente
              <ArrowRight aria-hidden="true" className="size-5" />
            </Button>
          </StepActions>
        </form>
      ) : (
        content
      )}
    </div>
  );
}
