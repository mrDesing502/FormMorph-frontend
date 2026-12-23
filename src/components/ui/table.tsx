import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

/**
 * El desplazamiento horizontal queda dentro de la tabla, nunca en la página.
 * El contenedor recibe foco para poder desplazarlo con teclado.
 */
export function Table({
  caption,
  captionHidden = false,
  className,
  children,
  ...props
}: ComponentProps<'table'> & { caption: string; captionHidden?: boolean }) {
  return (
    <div
      role="region"
      aria-label={caption}
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className="elevation-rest w-full min-w-0 overflow-x-auto rounded-card border"
    >
      <table {...props} className={cn('w-full border-collapse text-sm', className)}>
        <caption className={cn('p-3 text-left font-semibold', captionHidden && 'sr-only')}>
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );
}

export function TableHeader(props: ComponentProps<'thead'>) {
  return <thead {...props} />;
}

export function TableBody(props: ComponentProps<'tbody'>) {
  return <tbody {...props} />;
}

export function TableRow({ className, ...props }: ComponentProps<'tr'>) {
  return <tr {...props} className={cn('border-t [tbody>&]:hover:bg-muted', className)} />;
}

export function TableHead({ className, ...props }: ComponentProps<'th'>) {
  return (
    <th
      scope="col"
      {...props}
      className={cn('px-3 py-2 text-left font-semibold text-muted-foreground', className)}
    />
  );
}

export function TableCell({ className, ...props }: ComponentProps<'td'>) {
  return <td {...props} className={cn('px-3 py-3 align-middle', className)} />;
}
