import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import type { Template } from '@/api/templates';
import { PreviewButton, QuestionWorkbench } from '@/components/form-editor';
import { LeaveGuard } from '@/components/leave-guard';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { DetailFields } from './detail-fields';
import { ProblemSummary } from './problem-summary';
import type { TemplateBody } from './schema';
import { QUESTIONS_ID, useTemplateForm } from './use-template-form';

export const LIST_PATH = '/plataforma/plantillas';

export function BackLink() {
  return (
    <Link to={LIST_PATH} className={buttonVariants({ variant: 'ghost', className: 'self-start' })}>
      <ArrowLeft aria-hidden="true" className="mr-2 size-4" />
      Volver a plantillas
    </Link>
  );
}

type Props = {
  heading: string;
  template?: Template;
  saveLabel: string;
  onSave: (body: TemplateBody) => Promise<boolean>;
  /** Aviso del último envío. */
  notice?: ReactNode;
  /** No se puede enviar por ahora. */
  blocked?: boolean;
  /** Ya se creó: no hay nada que retener. */
  done?: boolean;
  /** Impide escribir mientras se envía lo que no se podrá seguir editando aquí. */
  freezeWhileSaving?: boolean;
};

export function TemplateEditor({
  heading,
  template,
  saveLabel,
  onSave,
  notice,
  blocked = false,
  done = false,
  freezeWhileSaving = false,
}: Props) {
  const form = useTemplateForm(template, onSave);
  const { editor, details, saving } = form;
  const consentText = details.consentText.trim();

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <BackLink />
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl wrap-anywhere">{heading}</h1>
        <PreviewButton
          title={details.title}
          draft={{ ...editor.draft, settings: consentText ? { consentText } : {} }}
          emptyDescription="Agrega una pregunta para ver cómo se verá la plantilla."
        />
      </header>

      <ProblemSummary items={form.summary} submitCount={form.submitCount} />

      <div
        className="flex min-w-0 flex-col gap-4"
        inert={freezeWhileSaving && (saving || done)}
      >
        <DetailFields form={form} />
        <div id={QUESTIONS_ID} tabIndex={-1} className="min-w-0 rounded-card">
          <QuestionWorkbench
            editor={editor}
            limitMessage="Una plantilla admite hasta 100 preguntas."
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3 border-t pt-4">
        <div aria-live="polite" className="empty:hidden">
          {notice}
        </div>
        <p id="aviso-guardado" className="text-sm text-muted-foreground">
          Todas las organizaciones ven el cambio de inmediato. Los formularios que ya crearon con una
          plantilla no cambian.
        </p>
        <Button
          variant="highlight"
          size="lg"
          className="self-stretch sm:self-start"
          aria-describedby="aviso-guardado"
          loading={saving}
          disabled={blocked || done}
          onClick={() => void form.submit()}
        >
          {saveLabel}
        </Button>
      </div>

      <LeaveGuard
        when={form.dirty && !done}
        scope="platform"
        description="Si sales ahora, se pierde lo que escribiste en la plantilla."
      />
    </div>
  );
}
