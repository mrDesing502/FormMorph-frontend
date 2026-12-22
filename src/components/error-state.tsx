import { CloudAlert, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** El texto lo decide quien lo usa (a partir del `code` del error). */
export function ErrorState({
  title = 'Algo salió mal',
  description = 'Revisa tu conexión e inténtalo de nuevo.',
  action,
  className,
}: {
  title?: string;
  description?: string;
  action?: { label?: string; onClick: () => void; loading?: boolean; disabled?: boolean };
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center gap-3 px-4 py-12 text-center', className)}
    >
      <CloudAlert aria-hidden="true" className="size-10 text-destructive" />
      <h2 className="text-lg">{title}</h2>
      <p className="max-w-prose text-muted-foreground">{description}</p>
      {action && (
        <Button
          variant="secondary"
          loading={action.loading}
          disabled={action.disabled}
          onClick={action.onClick}
        >
          <RotateCw aria-hidden="true" className="size-4" />
          {action.label ?? 'Reintentar'}
        </Button>
      )}
    </div>
  );
}
