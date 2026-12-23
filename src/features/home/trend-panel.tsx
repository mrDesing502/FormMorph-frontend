import { useQuery } from '@tanstack/react-query';
import { ChartColumn } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '@/api/errors';
import type { FormSummary } from '@/api/forms';
import { statsOptions } from '@/api/stats';
import { ErrorState } from '@/components/error-state';
import { SuppressedState } from '@/components/stats/suppressed-state';
import { buttonVariants } from '@/components/ui/button-variants';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { formPath } from './form-path';
import type { Period } from './last-30-days';

// Recharts pesa: la pantalla no lo espera.
const TrendChart = lazy(async () => ({
  default: (await import('@/components/charts/trend-chart')).TrendChart,
}));

const chartSkeleton = (
  <SkeletonGroup label="Cargando tendencia…">
    <Skeleton className="h-10 w-32" />
    <Skeleton className="h-56 rounded-card" />
  </SkeletonGroup>
);

/** `forms`: publicados ya cargados, del más reciente al más antiguo. Al menos uno. */
export function TrendPanel({
  forms,
  period,
  className,
}: {
  forms: [FormSummary, ...FormSummary[]];
  period: Period;
  className?: string;
}) {
  const [selected, setSelected] = useState<string>();
  const form = forms.find((item) => item.id === selected) ?? forms[0];
  const query = useQuery(statsOptions(form.id, period.params));
  const stats = query.data;

  return (
    <section
      aria-labelledby="home-trend"
      className={cn(
        'elevation-rest flex min-w-0 flex-col gap-4 rounded-block border bg-card p-4 md:p-6',
        className,
      )}
    >
      <div className="flex flex-col gap-1">
        <h2 id="home-trend" className="text-lg">
          Últimos 30 días
        </h2>
        <p className="min-w-0 text-muted-foreground break-words">{form.title}</p>
      </div>

      {forms.length > 1 && (
        <SelectField
          label="Formulario"
          value={form.id}
          onValueChange={setSelected}
          options={forms.map((item) => ({ value: item.id, label: item.title }))}
        />
      )}

      {!stats ? (
        query.isError ? (
          <ErrorState
            title="No pudimos cargar la tendencia"
            description={errorMessage(query.error)}
            action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
          />
        ) : (
          chartSkeleton
        )
      ) : stats.suppressed ? (
        <SuppressedState />
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-display text-4xl font-bold tabular-nums">{stats.total}</span>
            <span className="text-muted-foreground">
              {stats.total === 1 ? 'respuesta' : 'respuestas'} a la versión actual
            </span>
          </p>
          <Suspense fallback={chartSkeleton}>
            <TrendChart
              key={form.id}
              trend={stats.trend}
              granularity="day"
              anonymous={form.anonymous}
              from={period.first}
              to={period.today}
            />
          </Suspense>
        </>
      )}

      <Link
        to={formPath(form.id, 'analisis')}
        className={cn(buttonVariants({ variant: 'secondary' }), 'gap-2 self-start')}
      >
        <ChartColumn aria-hidden="true" className="size-4" />
        Ver análisis completo
      </Link>
    </section>
  );
}
