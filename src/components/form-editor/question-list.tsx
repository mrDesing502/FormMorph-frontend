import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { MAX_FIELDS } from '@/lib/form-schema';
import type { EditorState } from './editor-state';
import type { EditorProblem } from './problems';
import { QuestionCard, type CardActions } from './question-card';

const INSTRUCTIONS =
  'Para ordenar, presiona espacio o Enter, muévela con las flechas y vuelve a presionar para soltar. Escape cancela.';

export function QuestionList({
  state,
  problems,
  readOnly,
  actions,
}: {
  state: EditorState;
  problems: readonly EditorProblem[];
  readOnly: boolean;
  actions: CardActions;
}) {
  // dnd-kit desplaza la página desde JavaScript: el CSS de movimiento reducido no lo alcanza.
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      scrollBehavior: reduced ? 'auto' : 'smooth',
    }),
  );
  const uids = state.fields.map((field) => state.uids.get(field.fieldKey) ?? field.fieldKey);
  const total = uids.length;
  const position = (id: UniqueIdentifier) => uids.indexOf(String(id)) + 1;
  const where = (id: UniqueIdentifier) => `posición ${position(id)} de ${total}`;

  const announcements: Announcements = {
    onDragStart: ({ active }) => `Tomaste la pregunta. Está en la ${where(active.id)}.`,
    onDragOver: ({ over }) => (over ? `La pregunta pasa a la ${where(over.id)}.` : undefined),
    onDragEnd: ({ over }) =>
      over ? `Soltaste la pregunta en la ${where(over.id)}.` : 'Soltaste la pregunta.',
    onDragCancel: () => 'Cancelaste el movimiento.',
  };

  function handleDragEnd({ active, over }: DragEndEvent) {
    const field = state.fields[position(active.id) - 1];
    if (field && over && over.id !== active.id) actions.move(field.fieldKey, position(over.id) - 1);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      accessibility={{ announcements, screenReaderInstructions: { draggable: INSTRUCTIONS } }}
    >
      <SortableContext items={uids} strategy={verticalListSortingStrategy}>
        <ol className="flex flex-col gap-3">
          {state.fields.map((field, index) => (
            <QuestionCard
              key={uids[index]}
              uid={uids[index] ?? field.fieldKey}
              field={field}
              fields={state.fields}
              index={index}
              total={total}
              selected={state.selected === field.fieldKey}
              problems={problems.filter((problem) => problem.fieldKey === field.fieldKey)}
              readOnly={readOnly}
              full={total >= MAX_FIELDS}
              actions={actions}
            />
          ))}
        </ol>
      </SortableContext>
    </DndContext>
  );
}
