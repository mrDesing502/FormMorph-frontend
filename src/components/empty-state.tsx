import { Inbox, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Qué es, por qué está vacío y una acción. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  description,
  action,
  className,
  titleAs: Title = 'h2',
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
  /** `h1` cuando el estado vacío es toda la pantalla. */
  titleAs?: 'h1' | 'h2';
}) {
  return (
    <div className={cn('flex flex-col items-center gap-3 px-4 py-12 text-center', className)}>
      <Icon aria-hidden="true" className="size-10 text-primary" />
      <Title className="text-lg">{title}</Title>
      <p className="max-w-prose text-muted-foreground">{description}</p>
      {action}
    </div>
  );
}
