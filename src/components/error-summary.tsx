import { CircleAlert } from 'lucide-react';
import { useEffect, useRef, type MouseEvent } from 'react';
import { cn } from '@/lib/cn';

export type ErrorSummaryItem = { fieldId: string; message: string };

/**
 * Resumen enlazado a cada campo. Toma el foco en cada envío fallido (`submitCount` de
 * react-hook-form), no cuando un error reaparece al escribir. Con react-hook-form
 * usa `shouldFocusError: false` para que no compitan.
 */
export function ErrorSummary({
  errors,
  submitCount,
  title = 'Revisa estos datos',
  className,
}: {
  errors: readonly ErrorSummaryItem[];
  submitCount: number;
  title?: string;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (submitCount > 0) ref.current?.focus();
  }, [submitCount]);

  if (errors.length === 0) return null;

  function focusField(event: MouseEvent, fieldId: string) {
    event.preventDefault();
    const field = document.getElementById(fieldId);
    field?.focus();
    field?.scrollIntoView?.({ block: 'center' });
  }

  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className={cn('rounded-card border border-destructive bg-card p-4', className)}
    >
      <p className="flex items-center gap-2 font-semibold text-destructive">
        <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
        {title}
      </p>
      <ul className="mt-1">
        {errors.map(({ fieldId, message }) => (
          <li key={fieldId}>
            <a
              href={`#${fieldId}`}
              onClick={(event) => focusField(event, fieldId)}
              className="inline-flex min-h-11 items-center rounded-control underline underline-offset-4 hover:text-destructive"
            >
              {message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
