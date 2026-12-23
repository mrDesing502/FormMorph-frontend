import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  ArrowDown,
  ArrowUp,
  Asterisk,
  CircleAlert,
  Copy,
  GitBranch,
  GripVertical,
  Lock,
  Settings2,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { describeCondition } from '@/lib/describe-condition';
import { FIELD_FAMILIES, FIELD_TYPES } from '@/lib/field-types';
import type { FieldDef } from '@/lib/form-schema';
import type { EditorProblem } from './problems';

export interface CardActions {
  select: (fieldKey: string) => void;
  openProperties: (fieldKey: string) => void;
  move: (fieldKey: string, to: number) => void;
  duplicate: (fieldKey: string) => void;
  remove: (fieldKey: string) => void;
}

export function QuestionCard({
  uid,
  field,
  fields,
  index,
  total,
  selected,
  problems,
  readOnly,
  full,
  actions,
}: {
  uid: string;
  field: FieldDef;
  /** Para contar las condiciones con los textos de las otras preguntas. */
  fields: readonly FieldDef[];
  index: number;
  total: number;
  selected: boolean;
  problems: readonly EditorProblem[];
  readOnly: boolean;
  full: boolean;
  actions: CardActions;
}) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, isDragging } =
    useSortable({
      id: uid,
      disabled: readOnly,
      attributes: { roleDescription: 'elemento que se puede ordenar' },
    });
  const { family, icon: Icon, name } = FIELD_TYPES[field.type];
  const number = index + 1;
  const { fieldKey } = field;

  return (
    <li
      ref={setNodeRef}
      data-uid={uid}
      // dnd-kit mueve la tarjeta con `transform`.
      style={{ transform: CSS.Translate.toString(transform) }}
      className={cn(
        'elevation-rest relative flex flex-col gap-2 overflow-hidden rounded-card border bg-card p-3 pl-5',
        !isDragging && 'transition-transform duration-morph ease-spring-soft',
        selected && 'border-primary ring-1 ring-primary',
        problems.length > 0 && 'border-destructive',
        isDragging && 'elevation-floating z-10',
      )}
    >
      <span
        aria-hidden="true"
        className={cn('absolute inset-y-0 left-0 w-1.5', FIELD_FAMILIES[family].stripeClass)}
      />
      <button
        type="button"
        data-action="select"
        aria-current={selected || undefined}
        onClick={() => actions.select(fieldKey)}
        className="flex min-h-11 w-full min-w-0 cursor-pointer flex-col items-start gap-1 rounded-control text-left"
      >
        <span className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
          <Icon aria-hidden="true" className="size-4" />
          {number}. {name}
        </span>
        <span className="w-full text-base break-words">
          {field.label.trim() || <span className="text-muted-foreground">Sin texto</span>}
        </span>
      </button>

      {(field.required || field.sensitive || field.visibleIf || field.requiredIf) && (
        <div className="flex flex-wrap gap-1">
          {field.required && <Badge icon={Asterisk}>Obligatoria</Badge>}
          {field.sensitive && <Badge icon={Lock}>Sensible</Badge>}
          {(field.visibleIf || field.requiredIf) && <Badge icon={GitBranch}>Condicional</Badge>}
        </div>
      )}

      {field.visibleIf && (
        <p className="text-sm text-muted-foreground wrap-anywhere">
          Se muestra: {describeCondition(field.visibleIf, fields)}
        </p>
      )}
      {field.requiredIf && (
        <p className="text-sm text-muted-foreground wrap-anywhere">
          Obligatoria: {describeCondition(field.requiredIf, fields)}
        </p>
      )}

      {problems.map((problem, i) => (
        <p key={i} className="flex items-start gap-2 text-sm font-medium text-destructive">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {problem.message}
        </p>
      ))}

      <div className="flex flex-wrap items-center justify-end lg:max-xl:gap-0 gap-1">
        {!readOnly && (
          <>
            <Button
              ref={setActivatorNodeRef}
              {...attributes}
              {...listeners}
              size="icon"
              variant="ghost"
              data-action="drag"
              aria-label={`Arrastrar la pregunta ${number}`}
              className="mr-auto cursor-grab touch-none"
            >
              <GripVertical aria-hidden="true" className="size-5" />
            </Button>
            {/* Por pares: si no caben, ningún botón queda suelto. */}
            <span className="flex">
              <Button
                size="icon"
                variant="ghost"
                data-action="up"
                aria-label={`Subir la pregunta ${number}`}
                disabled={index === 0}
                onClick={() => actions.move(fieldKey, index - 1)}
              >
                <ArrowUp aria-hidden="true" className="size-5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                data-action="down"
                aria-label={`Bajar la pregunta ${number}`}
                disabled={index === total - 1}
                onClick={() => actions.move(fieldKey, index + 1)}
              >
                <ArrowDown aria-hidden="true" className="size-5" />
              </Button>
            </span>
            <span className="flex">
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Duplicar la pregunta ${number}`}
                disabled={full}
                onClick={() => actions.duplicate(fieldKey)}
              >
                <Copy aria-hidden="true" className="size-5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`Borrar la pregunta ${number}`}
                onClick={() => actions.remove(fieldKey)}
              >
                <Trash2 aria-hidden="true" className="size-5" />
              </Button>
            </span>
          </>
        )}
        <Button
          size="icon"
          variant="ghost"
          data-action="properties"
          aria-label={`Propiedades de la pregunta ${number}`}
          className="lg:hidden"
          onClick={() => actions.openProperties(fieldKey)}
        >
          <Settings2 aria-hidden="true" className="size-5" />
        </Button>
      </div>
    </li>
  );
}
