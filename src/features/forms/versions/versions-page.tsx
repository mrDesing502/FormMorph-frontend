import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ApiError, errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { formOptions, versionsOptions } from '../api';
import { FormStatusBadge } from '../form-status';
import { readSelection } from './selection';
import { Timeline } from './timeline';
import { VersionPanel } from './version-panel';

export function Component() {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const canWrite = useCan()('forms.write');
  const form = useQuery(formOptions(id)).data;
  const query = useInfiniteQuery(versionsOptions(id));
  const versions = query.data?.pages.flatMap((page) => page.items);
  // Llegan de la más nueva a la más antigua.
  const latest = versions?.[0]?.version;
  const selection = readSelection(params);

  function content() {
    if (!versions) {
      if (!query.isError) {
        return (
          <SkeletonGroup label="Cargando versiones…">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-24 rounded-card" />
            ))}
          </SkeletonGroup>
        );
      }
      if (query.error instanceof ApiError && query.error.code === 'NOT_FOUND') {
        return (
          <EmptyState
            title="No encontramos este formulario"
            description="Puede que la dirección esté mal escrita."
            action={
              <Link to="/app/formularios" className={buttonVariants({ variant: 'secondary' })}>
                Ver mis formularios
              </Link>
            }
          />
        );
      }
      return (
        <ErrorState
          title="No pudimos cargar las versiones"
          description={errorMessage(query.error)}
          action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
        />
      );
    }

    if (latest === undefined) {
      return (
        <EmptyState
          icon={History}
          title="Todavía no hay versiones"
          description="Cada vez que se publica el formulario se guarda una versión aquí. Aún no se ha publicado."
          action={
            canWrite &&
            form?.status !== 'archived' && (
              <Link
                to={`/app/formularios/${encodeURIComponent(id)}/editar`}
                className={buttonVariants()}
              >
                Ir al editor
              </Link>
            )
          }
        />
      );
    }

    return (
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <h2 className="text-xl">Historial</h2>
          <Timeline
            versions={versions}
            latest={latest}
            viewing={selection.kind === 'view' ? selection.version : undefined}
          />
          {query.isFetchNextPageError && (
            <Alert tone="error">No pudimos cargar más. {errorMessage(query.error)}</Alert>
          )}
          {query.hasNextPage && (
            <Button
              variant="secondary"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Cargar más
            </Button>
          )}
        </div>
        <VersionPanel formId={id} selection={selection} latest={latest} />
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl">Versiones</h1>
        {form && <FormStatusBadge status={form.status} />}
      </div>
      {form && <p className="wrap-anywhere text-muted-foreground">{form.title}</p>}
      {content()}
    </div>
  );
}
