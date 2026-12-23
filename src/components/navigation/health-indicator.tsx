import { useQuery } from '@tanstack/react-query';
import { CircleCheck, CircleDashed, DatabaseZap, TriangleAlert, WifiOff } from 'lucide-react';
import { fetchHealth } from '@/api/health';
import { cn } from '@/lib/cn';

export const HEALTH_INTERVAL_MS = 60_000;

export function HealthIndicator({ className }: { className?: string }) {
  const { data, isError } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(signal),
    refetchInterval: HEALTH_INTERVAL_MS,
    refetchIntervalInBackground: false,
    retry: false,
    // Sin red también debe consultar y fallar, no quedarse en pausa.
    networkMode: 'always',
  });

  const [Icon, label] = isError
    ? [WifiOff, 'Sin conexión con el servidor']
    : !data
      ? [CircleDashed, 'Comprobando…']
      : data.db === 'down'
        ? [DatabaseZap, 'Base de datos caída']
        : data.status === 'error'
          ? [TriangleAlert, 'El servidor tiene problemas']
          : [CircleCheck, 'En línea'];

  return (
    <p role="status" className={cn('flex items-center gap-1.5 text-xs font-medium', className)}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      {label}
    </p>
  );
}
