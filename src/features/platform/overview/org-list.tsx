import { CircleCheck } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';

/** Cuántas se ven antes de «Ver todas»: la API no pagina estas listas. */
const PREVIEW = 5;

export function OrgList<T extends { id: string }>({
  title,
  hint,
  empty,
  items,
  children,
}: {
  title: string;
  hint: string;
  empty: string;
  items: T[];
  children: (item: T) => ReactNode;
}) {
  const id = useId();
  const [all, setAll] = useState(false);
  const shown = all ? items : items.slice(0, PREVIEW);

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border bg-card p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-title`} className="text-lg">
          {title}
          {items.length > 0 && <span className="tabular-nums"> ({items.length})</span>}
        </h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {items.length === 0 ? (
        <p className="flex items-start gap-2">
          <CircleCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
          {empty}
        </p>
      ) : (
        <ul id={`${id}-list`} className="flex flex-col divide-y">
          {shown.map((item) => (
            <li key={item.id} className="flex min-w-0 flex-col items-start gap-1 py-3">
              {children(item)}
            </li>
          ))}
        </ul>
      )}
      {items.length > PREVIEW && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          aria-expanded={all}
          aria-controls={`${id}-list`}
          onClick={() => setAll(!all)}
        >
          {all ? 'Ver menos' : `Ver todas (${items.length})`}
          <span className="sr-only">: {title}</span>
        </Button>
      )}
    </section>
  );
}
