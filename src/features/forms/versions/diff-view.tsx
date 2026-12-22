import {
  ArrowUpDown,
  CircleMinus,
  CirclePlus,
  FileText,
  PencilLine,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { describeCondition } from '@/lib/describe-condition';
import { FIELD_TYPES } from '@/lib/field-types';
import type { FieldDef } from '@/lib/form-schema';
import { isSameContent, type FieldChange, type VersionDiff } from '@/lib/version-diff';

const quote = (items: readonly string[]) => items.map((item) => `“${item}”`).join(', ');

interface Fields {
  before: readonly FieldDef[];
  after: readonly FieldDef[];
}

function changeLines(change: FieldChange, fields: Fields): string[] {
  switch (change.kind) {
    case 'label':
      return [`Texto: antes “${change.before}”, ahora “${change.after}”.`];
    case 'type':
      return [
        `Tipo: antes ${FIELD_TYPES[change.before].name}, ahora ${FIELD_TYPES[change.after].name}.`,
      ];
    case 'required':
      return [change.after ? 'Ahora es obligatoria.' : 'Ahora es opcional.'];
    case 'sensitive':
      return [change.after ? 'Ahora es un dato sensible.' : 'Ya no es un dato sensible.'];
    case 'options':
      return [
        ...(change.added.length ? [`Opciones añadidas: ${quote(change.added)}.`] : []),
        ...(change.removed.length ? [`Opciones quitadas: ${quote(change.removed)}.`] : []),
        ...(change.reordered ? ['Las opciones cambiaron de orden.'] : []),
      ];
    case 'min':
    case 'max': {
      const name = change.kind === 'min' ? 'Mínimo' : 'Máximo';
      return [
        `${name}: antes ${change.before ?? 'sin límite'}, ahora ${change.after ?? 'sin límite'}.`,
      ];
    }
    case 'visibleIf':
    case 'requiredIf': {
      const name = change.kind === 'visibleIf' ? 'Cuándo se muestra' : 'Cuándo es obligatoria';
      const before = change.before
        ? describeCondition(change.before, fields.before)
        : 'sin condición';
      const after = change.after
        ? describeCondition(change.after, fields.after)
        : 'sin condición';
      return [`${name}. Antes: ${before}. Ahora: ${after}.`];
    }
  }
}

function Group({
  title,
  icon: Icon,
  items,
}: {
  title: string;
  icon: LucideIcon;
  items: { key: string; content: ReactNode }[];
}) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-base">
        <Icon aria-hidden="true" className="size-5 shrink-0 text-primary" />
        {title} ({items.length})
      </h3>
      <ul className="flex flex-col gap-2">
        {items.map(({ key, content }) => (
          <li
            key={key}
            className="rounded-card border border-foreground/10 bg-card p-4 text-sm wrap-anywhere"
          >
            {content}
          </li>
        ))}
      </ul>
    </section>
  );
}

const placed = ({ field, position }: { field: FieldDef; position: number }) => ({
  key: field.fieldKey,
  content: (
    <>
      <p className="font-semibold">{field.label}</p>
      <p className="text-muted-foreground">
        {FIELD_TYPES[field.type].name}, posición {position}
      </p>
    </>
  ),
});

export function DiffView({ diff, fields }: { diff: VersionDiff; fields: Fields }) {
  if (isSameContent(diff)) {
    return <p role="status">No hay diferencias entre estas dos versiones.</p>;
  }
  const { added, removed, changed, moved, consent } = diff;

  return (
    <div className="flex flex-col gap-6">
      <Group title="Preguntas añadidas" icon={CirclePlus} items={added.map(placed)} />
      <Group title="Preguntas quitadas" icon={CircleMinus} items={removed.map(placed)} />
      <Group
        title="Preguntas cambiadas"
        icon={PencilLine}
        items={changed.map(({ after, changes }) => ({
          key: after.fieldKey,
          content: (
            <>
              <p className="font-semibold">{after.label}</p>
              <ul className="list-disc pl-5">
                {changes
                  .flatMap((change) => changeLines(change, fields))
                  .map((line) => (
                    <li key={line}>{line}</li>
                  ))}
              </ul>
            </>
          ),
        }))}
      />
      <Group
        title="Preguntas movidas"
        icon={ArrowUpDown}
        items={moved.map(({ field, from, to }) => ({
          key: field.fieldKey,
          content: (
            <>
              <p className="font-semibold">{field.label}</p>
              <p className="text-muted-foreground">
                De la posición {from} a la {to}
              </p>
            </>
          ),
        }))}
      />
      <Group
        title="Texto de consentimiento"
        icon={FileText}
        items={
          consent
            ? [
                {
                  key: 'consent',
                  content: (
                    <dl className="flex flex-col gap-2 whitespace-pre-line">
                      <div>
                        <dt className="font-semibold">Antes</dt>
                        <dd>{consent.before ?? 'Sin texto propio'}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold">Ahora</dt>
                        <dd>{consent.after ?? 'Sin texto propio'}</dd>
                      </div>
                    </dl>
                  ),
                },
              ]
            : []
        }
      />
    </div>
  );
}
