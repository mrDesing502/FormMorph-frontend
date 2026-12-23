import { useInfiniteQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '@/api/errors';
import { formsListOptions, type FormSummary } from '@/api/forms';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { last30Days } from './last-30-days';
import { PublishGuide } from './publish-guide';
import { QuickLinks } from './quick-links';
import { RecentForms } from './recent-forms';
import { StatusSummary } from './status-summary';
import { TrendPanel } from './trend-panel';

/** Cada tarjeta reciente pide sus estadísticas: la API no tiene un resumen conjunto. */
const MAX_RECENT = 4;
const MAIN_CLASS = 'md:col-span-2 xl:col-span-3';

function Welcome() {
  const canWrite = useCan()('forms.write');

  return (
    <EmptyState
      icon={FileText}
      title="Todavía no hay formularios"
      description={
        canWrite
          ? 'Parte de una plantilla o empieza en blanco. Cuando publiques, verás aquí las respuestas.'
          : 'Cuando alguien con permiso de edición cree uno, lo verás aquí.'
      }
      action={
        canWrite && (
          <div className="flex flex-wrap justify-center gap-2">
            <Link to="/app/plantillas" className={buttonVariants({ variant: 'highlight' })}>
              Usar una plantilla
            </Link>
            <Link to="/app/formularios" className={buttonVariants({ variant: 'secondary' })}>
              Crear en blanco
            </Link>
          </div>
        )
      }
    />
  );
}

function Dashboard({ forms, hasMore }: { forms: FormSummary[]; hasMore: boolean }) {
  // Fijo mientras la pantalla esté abierta: otros límites serían otra consulta.
  const [period] = useState(() => last30Days());
  const published = forms.filter((form) => form.status === 'published');
  const [first, ...rest] = published;

  return (
    <>
      <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-4">
        {first ? (
          <TrendPanel forms={[first, ...rest]} period={period} className={MAIN_CLASS} />
        ) : (
          <PublishGuide
            draft={forms.find((form) => form.status === 'draft')}
            hasMore={hasMore}
            className={MAIN_CLASS}
          />
        )}
        {/* En dos columnas van lado a lado; en una y en cuatro, apilados. */}
        <div className="grid min-w-0 grid-cols-1 items-start gap-4 md:col-span-2 md:grid-cols-2 xl:col-span-1 xl:grid-cols-1">
          <StatusSummary forms={forms} hasMore={hasMore} />
          <QuickLinks highlight={first !== undefined} />
        </div>
      </div>
      {first && <RecentForms forms={published.slice(0, MAX_RECENT)} period={period} />}
    </>
  );
}

export function Component() {
  const query = useInfiniteQuery(formsListOptions());
  const forms = query.data?.pages.flatMap((page) => page.items);

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <h1 className="text-2xl">Inicio</h1>
      {!forms ? (
        query.isError ? (
          <ErrorState
            title="No pudimos cargar tu inicio"
            description={errorMessage(query.error)}
            action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
          />
        ) : (
          <SkeletonGroup
            label="Cargando inicio…"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
          >
            <Skeleton className="h-80 rounded-block md:col-span-2 xl:col-span-3" />
            <Skeleton className="h-48 rounded-card md:col-span-2 xl:col-span-1" />
          </SkeletonGroup>
        )
      ) : forms.length === 0 ? (
        <Welcome />
      ) : (
        <>
          {query.isRefetchError && (
            <Alert tone="error">
              No pudimos actualizar tus formularios. {errorMessage(query.error)}
            </Alert>
          )}
          <Dashboard forms={forms} hasMore={query.hasNextPage} />
        </>
      )}
    </div>
  );
}
