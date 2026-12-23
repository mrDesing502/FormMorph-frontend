import { useId, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export type RadioOption = { value: string | number | boolean; label: string };

const LOOKS = {
  list: {
    box: 'flex flex-col',
    label: 'gap-3 px-2 hover:bg-muted',
    input: 'size-5 shrink-0 accent-primary',
  },
  chips: {
    box: 'grid grid-cols-4 gap-1 @2xs:grid-cols-6 @xl:grid-cols-11',
    label:
      'justify-center border border-input bg-card font-semibold tabular-nums hover:bg-muted has-checked:border-primary has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring',
    input: 'sr-only',
  },
};

/** Radios nativos (las flechas vienen del navegador), con opción de quitar la selección. */
export function RadioSet({
  id,
  look,
  options,
  value,
  onChange,
  clearable,
  invalid,
}: {
  id: string;
  look: keyof typeof LOOKS;
  options: readonly RadioOption[];
  value: unknown;
  onChange: (value: unknown) => void;
  clearable: boolean;
  invalid: boolean;
}) {
  const name = useId();
  const first = useRef<HTMLInputElement>(null);
  const styles = LOOKS[look];
  const selected = options.some((option) => option.value === value);

  return (
    <>
      <div className={styles.box}>
        {options.map((option, index) => (
          // Por índice: mientras se edita puede haber opciones repetidas.
          <label
            key={index}
            className={cn(
              'flex min-h-11 min-w-0 cursor-pointer items-center rounded-control text-base has-disabled:cursor-not-allowed has-disabled:opacity-60',
              styles.label,
            )}
          >
            <input
              ref={index === 0 ? first : undefined}
              id={index === 0 ? id : undefined}
              type="radio"
              name={name}
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              aria-describedby={invalid ? `${id}-error` : undefined}
              className={styles.input}
            />
            <span className="min-w-0 wrap-anywhere">{option.label}</span>
          </label>
        ))}
      </div>
      {clearable && selected && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start underline underline-offset-4"
          onClick={() => {
            onChange(undefined);
            // El botón desaparece: el foco vuelve al grupo.
            first.current?.focus();
          }}
        >
          Quitar selección
        </Button>
      )}
    </>
  );
}
