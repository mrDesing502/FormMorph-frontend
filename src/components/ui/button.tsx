import type { VariantProps } from 'class-variance-authority';
import type { ComponentProps, MouseEvent } from 'react';
import { buttonVariants } from '@/components/ui/button-variants';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/cn';

type Variant = VariantProps<typeof buttonVariants>['variant'];

type BaseProps = Omit<ComponentProps<'button'>, 'aria-label'> & {
  variant?: Variant;
  loading?: boolean;
};

/** Un botón de solo icono no compila sin `aria-label`. */
export type ButtonProps = BaseProps &
  (
    | { size: 'icon'; 'aria-label': string }
    | { size?: 'sm' | 'md' | 'lg'; 'aria-label'?: string }
  );

export function Button({
  variant,
  size,
  loading = false,
  className,
  children,
  onClick,
  type = 'button',
  ...props
}: ButtonProps) {
  // Con `disabled` se perdería el foco: se bloquea el clic (y con él el envío del formulario).
  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  return (
    <button
      {...props}
      type={type}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      onClick={handleClick}
    >
      {/* El contenido sigue ocupando su sitio: el ancho no salta al cargar. */}
      <span className={cn('inline-flex items-center gap-2', loading && 'opacity-0')}>
        {children}
      </span>
      {loading && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      )}
    </button>
  );
}
