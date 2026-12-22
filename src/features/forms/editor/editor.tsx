import { Plus } from 'lucide-react';
import { useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import { EmptyState } from '@/components/empty-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/cn';
import { MAX_FIELDS, type Draft, type FieldType } from '@/lib/form-schema';
import { useSaveDraft, type FormDetail } from '../api';
import { commitLabelAction, editorReducer, initEditorState } from './editor-state';
import { LeaveGuard } from './leave-guard';
import { checkDraft } from './problems';
import { QuestionList } from './question-list';
import { SaveStatus } from './save-status';
import { SelectedPanel } from './selected-panel';
import { LIMIT_MESSAGE, TypePicker } from './type-picker';
import { useAutosave } from './use-autosave';
import { useConditionMemory } from './use-condition-memory';
import { useQuestionActions } from './use-question-actions';

/** Columnas laterales: siguen a la vista y se desplazan por su cuenta. */
const SIDE_CLASS =
  'hidden min-w-0 flex-col gap-3 p-1 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto';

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
  const [state, dispatch] = useReducer(editorReducer, initial.draft, initEditorState);
  const { fields } = state;
  // Los ajustes se editan en otra pantalla: van siempre los de la caché.
  const { settings } = form.draft;
  const draft = useMemo(() => ({ fields, settings }), [fields, settings]);
  // Si se publicó una versión (aquí o en otro lado), las claves ya no cambian.
  const [version, setVersion] = useState(form.currentVersion);
  if (form.currentVersion > version) {
    setVersion(form.currentVersion);
    dispatch({ type: 'markPublished' });
  }
  const memory = useConditionMemory(state);
  const { body, problems } = useMemo(
    () => checkDraft(draft, memory.unfinished),
    [draft, memory.unfinished],
  );
  const { mutateAsync } = useSaveDraft(initial.id);
  const autosave = useAutosave({
    draft,
    body,
    initial: initial.draft,
    readOnly: form.status === 'archived',
    save: mutateAsync,
  });
  const readOnly = autosave.status === 'locked';

  const canvas = useRef<HTMLElement>(null);
  const questions = useQuestionActions(state, dispatch, canvas);
  const [sheet, setSheet] = useState<'types' | 'properties' | null>(null);
  const picked = useRef(false);
  /** Pregunta cuyo botón abrió el panel móvil. */
  const opener = useRef<string | null>(null);
  const full = fields.length >= MAX_FIELDS;
  const selected = fields.find((field) => field.fieldKey === state.selected);

  const commit = (fieldKey: string) => {
    const action = commitLabelAction(state, fieldKey);
    if (action.type !== 'commitLabel') return;
    if (editorReducer(state, action) !== state) memory.renameKey(fieldKey, action.newKey);
    dispatch(action);
  };

  const cardActions = {
    select: (fieldKey: string) => dispatch({ type: 'select', fieldKey }),
    openProperties: (fieldKey: string) => {
      dispatch({ type: 'select', fieldKey });
      opener.current = state.uids.get(fieldKey) ?? fieldKey;
      setSheet('properties');
    },
    move: questions.move,
    duplicate: questions.duplicate,
    remove: questions.remove,
  };

  const panel = selected ? (
    <SelectedPanel
      key={state.uids.get(selected.fieldKey)}
      form={form}
      state={state}
      field={selected}
      problems={problems}
      readOnly={readOnly}
      memory={memory}
      dispatch={dispatch}
      questions={questions}
      onCommitLabel={() => commit(selected.fieldKey)}
    />
  ) : (
    <p className="text-sm text-muted-foreground">Elige una pregunta para ver sus propiedades.</p>
  );

  function pickFromSheet(type: FieldType) {
    picked.current = true;
    questions.add(type);
    setSheet(null);
  }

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
            markPublished: () => dispatch({ type: 'markPublished' }),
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

      <div
        className={cn(
          'grid min-w-0 gap-4 lg:items-start',
          readOnly
            ? 'lg:grid-cols-[minmax(0,1fr)_16rem] xl:grid-cols-[minmax(0,1fr)_20rem]'
            : 'lg:grid-cols-[11rem_minmax(0,1fr)_16rem] xl:grid-cols-[14rem_minmax(0,1fr)_20rem]',
        )}
      >
        {!readOnly && (
          <aside aria-labelledby="titulo-tipos" className={SIDE_CLASS}>
            <h2 id="titulo-tipos" className="text-lg">
              Tipos de pregunta
            </h2>
            <TypePicker full={full} onPick={questions.add} />
          </aside>
        )}

        <section ref={canvas} aria-labelledby="titulo-preguntas" className="flex min-w-0 flex-col gap-3">
          <h2 id="titulo-preguntas" data-canvas-title tabIndex={-1} className="text-lg">
            Preguntas
          </h2>
          {fields.length === 0 ? (
            <EmptyState
              title="Aún no hay preguntas"
              description={
                readOnly
                  ? 'Este formulario se archivó sin preguntas.'
                  : 'Agrega la primera eligiendo un tipo de pregunta.'
              }
            />
          ) : (
            <QuestionList
              state={state}
              problems={problems}
              readOnly={readOnly}
              actions={cardActions}
            />
          )}
          {full && !readOnly && <p className="text-sm text-muted-foreground">{LIMIT_MESSAGE}</p>}
          {!readOnly && (
            <Sheet
              open={sheet === 'types'}
              onOpenChange={(open) => setSheet(open ? 'types' : null)}
            >
              <SheetTrigger asChild>
                <Button variant="secondary" className="lg:hidden">
                  <Plus aria-hidden="true" className="size-4" />
                  Agregar pregunta
                </Button>
              </SheetTrigger>
              <SheetContent
                title="Agregar pregunta"
                onCloseAutoFocus={(event) => {
                  if (!picked.current) return;
                  picked.current = false;
                  event.preventDefault();
                  // El panel atrapaba el foco: ahora sí puede ir a la pregunta nueva.
                  canvas.current?.querySelector<HTMLElement>('[aria-current]')?.focus();
                }}
              >
                <TypePicker full={full} onPick={pickFromSheet} />
              </SheetContent>
            </Sheet>
          )}
        </section>

        <aside aria-labelledby="titulo-propiedades" className={SIDE_CLASS}>
          <h2 id="titulo-propiedades" className="text-lg">
            Propiedades
          </h2>
          {panel}
        </aside>
      </div>

      <Sheet
        open={sheet === 'properties'}
        onOpenChange={(open) => {
          if (open) return;
          // Cerrar el panel también cuenta como salir del texto.
          if (selected) commit(selected.fieldKey);
          setSheet(null);
        }}
      >
        <SheetContent
          title="Propiedades"
          onCloseAutoFocus={(event) => {
            // Sin disparador de Radix, el foco caería en <body>.
            event.preventDefault();
            const card = canvas.current?.querySelector(`[data-uid="${opener.current}"]`);
            (
              card?.querySelector<HTMLElement>('[data-action="properties"]') ??
              canvas.current?.querySelector<HTMLElement>('[data-canvas-title]')
            )?.focus();
          }}
        >
          {panel}
        </SheetContent>
      </Sheet>

      <LeaveGuard isPending={autosave.isPending} flush={autosave.flush} />
    </div>
  );
}
