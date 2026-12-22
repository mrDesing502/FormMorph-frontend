import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Dale con `className` la forma del contenido que reemplaza. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div aria-hidden="true" className={cn('h-4 animate-pulse rounded-control bg-muted', className)} />
  );
}

export function SkeletonGroup({
  label = 'Cargando…',
  className,
  children,
}: {
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="status" aria-busy="true" className={cn('flex flex-col gap-3', className)}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}
