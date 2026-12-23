import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { cn } from '@/lib/cn';
import { MAX_FIELDS, type FieldType } from '@/lib/form-schema';
import { commitLabelAction, editorReducer } from './editor-state';
import { QuestionList } from './question-list';
import { SelectedPanel } from './selected-panel';
import { LIMIT_MESSAGE, TypePicker } from './type-picker';
import type { FormEditor } from './use-form-editor';
import { useQuestionActions } from './use-question-actions';

/** Columnas laterales: siguen a la vista y se desplazan por su cuenta. */
const SIDE_CLASS =
  'hidden min-w-0 flex-col gap-3 p-1 lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto';

/** Tipos, preguntas y propiedades; en móvil, los lados se abren como paneles. */
export function QuestionWorkbench({
  editor,
  readOnly = false,
  anonymous = false,
  settingsHref,
  limitMessage = LIMIT_MESSAGE,
  readOnlyEmptyMessage,
}: {
  editor: FormEditor;
  readOnly?: boolean;
  /** No admite datos sensibles. */
  anonymous?: boolean;
  /** Dónde se quita el anonimato. */
  settingsHref?: string;
  /** Aviso al llegar al máximo de preguntas. */
  limitMessage?: string;
  /** Qué decir si está en solo lectura y sin preguntas. */
  readOnlyEmptyMessage?: string;
}) {
  const { state, dispatch, memory, problems } = editor;
  const { fields } = state;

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
      anonymous={anonymous}
      settingsHref={settingsHref}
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
    <>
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
            <TypePicker full={full} limitMessage={limitMessage} onPick={questions.add} />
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
                  ? (readOnlyEmptyMessage ?? 'No tiene preguntas.')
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
          {full && !readOnly && <p className="text-sm text-muted-foreground">{limitMessage}</p>}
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
                <TypePicker full={full} limitMessage={limitMessage} onPick={pickFromSheet} />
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
    </>
  );
}
