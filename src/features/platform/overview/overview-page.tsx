import { useQuery } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { formatDate } from '@/lib/dates';
import { OrgList } from './org-list';
import { ResponsesPanel } from './responses-panel';
import { platformStatsOptions, type PlatformStats } from './stats-api';
import { StatusCards } from './status-cards';

function Overview({ stats }: { stats: PlatformStats }) {
  if (Object.values(stats.orgsByStatus).every((count) => count === 0)) {
    return (
      <EmptyState
        icon={Building2}
        title="Aún no hay organizaciones"
        description="Cuando alguien pida una cuenta, la verás aquí para aprobarla."
      />
    );
  }

  return (
    <>
      <StatusCards counts={stats.orgsByStatus} />
      <ResponsesPanel days={stats.responsesPerDay} />
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <OrgList
          title="Cerca del límite"
          hint="Desde el 80 % del límite mensual. El mes empieza a las 6:00 p. m. de Guatemala del último día del mes anterior."
          empty="Ninguna organización está cerca de su límite."
          items={stats.nearLimit}
        >
          {({ name, used, limit }) => (
            <>
              <p className="max-w-full font-semibold wrap-anywhere">{name}</p>
              <p className="text-sm tabular-nums">
                {used} de {limit} respuestas este mes ({Math.floor((used * 100) / limit)} %)
              </p>
              <Badge tone={used >= limit ? 'error' : 'warning'}>
                {used > limit
                  ? 'Pasó el límite'
                  : used === limit
                    ? 'Límite alcanzado'
                    : 'Cerca del límite'}
              </Badge>
            </>
          )}
        </OrgList>
        <OrgList
          title="Inactivas"
          hint="Organizaciones activas sin respuestas en los últimos 30 días."
          empty="Todas las organizaciones activas recibieron respuestas."
          items={stats.inactiveOrgs}
        >
          {({ name, lastResponseAt }) => (
            <>
              <p className="max-w-full font-semibold wrap-anywhere">{name}</p>
              <p className="text-sm text-muted-foreground">
                {lastResponseAt
                  ? `Última respuesta: ${formatDate(lastResponseAt)}`
                  : 'Nunca ha recibido respuestas'}
              </p>
            </>
          )}
        </OrgList>
      </div>
    </>
  );
}

export function Component() {
  const query = useQuery(platformStatsOptions());
  const stats = query.data;

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <h1 className="text-2xl">Panel</h1>
      {stats ? (
        <>
          {query.isRefetchError && (
            <Alert tone="error">
              No pudimos actualizar el panel. {errorMessage(query.error)}
            </Alert>
          )}
          <Overview stats={stats} />
        </>
      ) : query.isError ? (
        <ErrorState
          title="No pudimos cargar el panel"
          description={errorMessage(query.error)}
          action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
        />
      ) : (
        <SkeletonGroup label="Cargando panel…" className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-28 rounded-card" />
          ))}
          <Skeleton className="col-span-full h-72 rounded-block" />
        </SkeletonGroup>
      )}
    </div>
  );
}
