import { useState, type ReactNode } from 'react';
import { QuestionWorkbench, useFormEditor } from '@/components/form-editor';
import { Alert } from '@/components/ui/alert';
import type { Draft } from '@/lib/form-schema';
import { useSaveDraft, type FormDetail } from '../api';
import { LeaveGuard } from './leave-guard';
import { SaveStatus } from './save-status';
import { useAutosave } from './use-autosave';

/** Lo que necesitan Vista previa y Publicar. */
export interface EditorControls {
  draft: Draft;
  /** `true` solo si todo lo último quedó guardado. */
  flush: () => Promise<boolean>;
  /** Tras publicar, las claves dejan de poder cambiar. */
  markPublished: () => void;
  readOnly: boolean;
  /** El servidor dijo que está archivado. */
  lock: () => void;
}

export function Editor({
  initial,
  form,
  actions: headerActions,
}: {
  /** Con lo que se abrió el editor: lo que llegue después no pisa lo escrito. */
  initial: FormDetail;
  form: FormDetail;
  /** Hueco de la cabecera: Vista previa y Publicar. */
  actions?: (controls: EditorControls) => ReactNode;
}) {
  // Los ajustes se editan en otra pantalla: van siempre los de la caché.
  const editor = useFormEditor(initial.draft, form.draft.settings);
  const { draft, body, problems, markPublished } = editor;
  // Si se publicó una versión (aquí o en otro lado), las claves ya no cambian.
  const [version, setVersion] = useState(form.currentVersion);
  if (form.currentVersion > version) {
    setVersion(form.currentVersion);
    markPublished();
  }
  const { mutateAsync } = useSaveDraft(initial.id);
  const autosave = useAutosave({
    draft,
    body,
    initial: initial.draft,
    readOnly: form.status === 'archived',
    save: mutateAsync,
  });
  const readOnly = autosave.status === 'locked';

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <header className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="min-w-0 text-2xl break-words">{form.title}</h1>
        <SaveStatus
          status={autosave.status}
          invalidCount={new Set(problems.map((problem) => problem.fieldKey)).size}
          error={autosave.error}
          onRetry={() => void autosave.flush()}
        />
        <div className="ml-auto flex flex-wrap gap-2 empty:hidden">
          {headerActions?.({
            draft,
            flush: autosave.flush,
            markPublished,
            readOnly,
            lock: autosave.lock,
          })}
        </div>
      </header>

      {readOnly && (
        <Alert tone="info" title="Formulario archivado">
          Puedes verlo, pero ya no se puede cambiar.
        </Alert>
      )}

      <QuestionWorkbench
        editor={editor}
        readOnly={readOnly}
        anonymous={form.anonymous}
        settingsHref={`/app/formularios/${encodeURIComponent(form.id)}/ajustes`}
        readOnlyEmptyMessage="Este formulario se archivó sin preguntas."
      />

      <LeaveGuard isPending={autosave.isPending} flush={autosave.flush} />
    </div>
  );
}
