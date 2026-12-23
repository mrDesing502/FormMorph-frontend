import { CircleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { SummaryItem } from './use-template-form';

/** Toma el foco en cada envío fallido; cada línea lleva al campo o a la pregunta. */
export function ProblemSummary({
  items,
  submitCount,
}: {
  items: readonly SummaryItem[];
  submitCount: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (submitCount > 0) ref.current?.focus();
  }, [submitCount]);

  if (items.length === 0) return null;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="rounded-card border border-destructive bg-card p-4"
    >
      <p className="flex items-center gap-2 font-semibold text-destructive">
        <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
        Revisa estos datos
      </p>
      <ul className="mt-1">
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={item.focus}
              className="min-h-11 cursor-pointer rounded-control text-left underline underline-offset-4 wrap-anywhere hover:text-destructive"
            >
              {item.message}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
