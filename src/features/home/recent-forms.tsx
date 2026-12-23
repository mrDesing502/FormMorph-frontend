import { useQuery } from '@tanstack/react-query';
import { ChartColumn, CircleCheck, EyeOff, Inbox, RotateCw } from 'lucide-react';
import { Link } from 'react-router';
import type { FormSummary } from '@/api/forms';
import { statsOptions } from '@/api/stats';
import { HiddenValue } from '@/components/stats/hidden-value';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { cn } from '@/lib/cn';
import { formPath } from './form-path';
import type { Period } from './last-30-days';

const linkClass = cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-2');

function RecentCard({ form, period }: { form: FormSummary; period: Period }) {
  // Misma clave que el bloque de tendencia: no se pide dos veces.
  const query = useQuery(statsOptions(form.id, period.params));
  const stats = query.data;

  return (
    <li className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border bg-card p-4">
      <h3 className="min-w-0 text-base font-semibold break-words">{form.title}</h3>
      <div className="flex flex-wrap gap-2">
        <Badge tone="success" icon={CircleCheck}>
          Publicado
        </Badge>
        {form.anonymous && <Badge icon={EyeOff}>Anónimo</Badge>}
      </div>

      <div className="mt-auto flex flex-col gap-1">
        {stats ? (
          stats.suppressed ? (
            <p className="flex min-h-9 items-center">
              <HiddenValue />
            </p>
          ) : (
            <p className="font-display text-3xl font-bold tabular-nums">{stats.total}</p>
          )
        ) : query.isError ? (
          <div role="alert" className="flex flex-col items-start gap-1">
            <p className="text-sm">No pudimos cargar la cifra.</p>
            <Button
              variant="secondary"
              size="sm"
              loading={query.isFetching}
              onClick={() => void query.refetch()}
            >
              <RotateCw aria-hidden="true" className="size-4" />
              Reintentar<span className="sr-only">: {form.title}</span>
            </Button>
          </div>
        ) : (
          <SkeletonGroup label={`Cargando respuestas de ${form.title}…`}>
            <Skeleton className="h-9 w-20" />
          </SkeletonGroup>
        )}
        <p className="text-xs text-muted-foreground">
          Respuestas de la versión actual, últimos 30 días
        </p>
      </div>

      <div className="flex flex-wrap gap-1">
        <Link to={formPath(form.id, 'analisis')} className={linkClass}>
          <ChartColumn aria-hidden="true" className="size-4" />
          Análisis<span className="sr-only">: {form.title}</span>
        </Link>
        <Link to={formPath(form.id, 'respuestas')} className={linkClass}>
          <Inbox aria-hidden="true" className="size-4" />
          Respuestas<span className="sr-only">: {form.title}</span>
        </Link>
      </div>
    </li>
  );
}

export function RecentForms({ forms, period }: { forms: FormSummary[]; period: Period }) {
  return (
    <section aria-labelledby="home-recent" className="flex min-w-0 flex-col gap-3">
      <h2 id="home-recent" className="text-lg">
        Formularios recientes
      </h2>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {forms.map((form) => (
          <RecentCard key={form.id} form={form} period={period} />
        ))}
      </ul>
    </section>
  );
}
