import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { FIELD_FAMILIES, FIELD_GROUPS } from '@/lib/field-types';
import { MAX_FIELDS, type FieldType } from '@/lib/form-schema';

export const LIMIT_MESSAGE = `Llegaste a ${MAX_FIELDS} preguntas, el máximo por formulario. Borra una para agregar otra.`;

export function TypePicker({
  full,
  limitMessage,
  onPick,
}: {
  full: boolean;
  limitMessage: string;
  onPick: (type: FieldType) => void;
}) {
  return (
    <div className="flex flex-col gap-4">
      {full && <p className="text-sm text-muted-foreground">{limitMessage}</p>}
      {FIELD_GROUPS.map((group) => (
        <div key={group.family} className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-sm">
            <span
              aria-hidden="true"
              className={cn('size-3 rounded-full', FIELD_FAMILIES[group.family].stripeClass)}
            />
            {group.label}
          </h3>
          {group.types.map(({ type, name, icon: Icon }) => (
            <Button
              key={type}
              variant="secondary"
              size="sm"
              disabled={full}
              className="shrink justify-start text-left [&>span]:justify-start"
              onClick={() => onPick(type)}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              {name}
            </Button>
          ))}
        </div>
      ))}
    </div>
  );
}
