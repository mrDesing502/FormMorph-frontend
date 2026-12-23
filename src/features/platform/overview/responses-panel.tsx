import { lazy, Suspense } from 'react';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import type { PlatformStats } from './stats-api';

// Recharts pesa: el resto del panel no lo espera.
const TrendChart = lazy(async () => ({
  default: (await import('@/components/charts/trend-chart')).TrendChart,
}));

export function ResponsesPanel({ days }: { days: PlatformStats['responsesPerDay'] }) {
  const total = days.reduce((sum, day) => sum + day.count, 0);

  return (
    <section
      aria-labelledby="platform-responses"
      className="elevation-rest flex min-w-0 flex-col gap-3 rounded-block border bg-card p-4 md:p-6"
    >
      <h2 id="platform-responses" className="text-lg">
        Respuestas de los últimos 30 días
      </h2>
      {total === 0 ? (
        <p className="text-muted-foreground">
          Ninguna organización ha recibido respuestas en este periodo.
        </p>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-4xl font-bold tabular-nums">{total}</span>
            <span className="text-muted-foreground">
              {total === 1 ? 'respuesta' : 'respuestas'} en total
            </span>
          </p>
          <Suspense
            fallback={
              <SkeletonGroup label="Cargando tendencia…">
                <Skeleton className="h-56 rounded-card" />
              </SkeletonGroup>
            }
          >
            <TrendChart
              trend={days.map((day) => ({ bucket: day.date, count: day.count }))}
              granularity="day"
              anonymous={false}
              from={days[0]?.date}
              to={days.at(-1)?.date}
            />
          </Suspense>
        </>
      )}
    </section>
  );
}
