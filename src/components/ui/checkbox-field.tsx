import { useId, type ComponentProps, type ReactNode } from 'react';
import { FieldError } from '@/components/ui/field';
import { cn } from '@/lib/cn';

type CheckboxFieldProps = Omit<ComponentProps<'input'>, 'type'> & {
  label: ReactNode;
  help?: ReactNode;
  error?: string;
};

/** Casilla nativa: sin marcar salvo que se pida (los consentimientos empiezan vacíos). */
export function CheckboxField({
  label,
  help,
  error,
  id,
  className,
  ...props
}: CheckboxFieldProps) {
  const generated = useId();
  const controlId = id ?? generated;
  const helpId = `${controlId}-ayuda`;
  const errorId = `${controlId}-error`;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-2 text-base hover:bg-muted has-disabled:cursor-not-allowed has-disabled:opacity-60">
        <input
          {...props}
          id={controlId}
          type="checkbox"
          aria-invalid={error ? true : undefined}
          aria-describedby={
            [error && errorId, help && helpId].filter(Boolean).join(' ') || undefined
          }
          className="size-5 shrink-0 cursor-pointer accent-primary disabled:cursor-not-allowed aria-invalid:outline-2 aria-invalid:outline-destructive"
        />
        {label}
      </label>
      {help && (
        <p id={helpId} className="px-2 text-sm text-muted-foreground">
          {help}
        </p>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
