import { useInfiniteQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { Link } from 'react-router';
import { errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { formsListOptions } from './api';
import { FormCard } from './list/form-card';
import { NewFormDialog } from './list/new-form-dialog';

export function Component() {
  const canWrite = useCan()('forms.write');
  const query = useInfiniteQuery(formsListOptions());
  const forms = query.data?.pages.flatMap((page) => page.items);
  const empty = forms?.length === 0;
  const templates = (
    <Link to="/app/plantillas" className={buttonVariants({ variant: 'secondary' })}>
      Ver plantillas
    </Link>
  );

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Formularios</h1>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            {/* Sin formularios, las plantillas se ofrecen en el estado vacío. */}
            {!empty && templates}
            {/* Siempre en el mismo sitio: al llegar la lista no se cierra ni pierde lo escrito. */}
            <NewFormDialog />
          </div>
        )}
      </div>

      {!forms ? (
        query.isError ? (
          <ErrorState
            title="No pudimos cargar tus formularios"
            description={errorMessage(query.error)}
            action={{
              onClick: () => void query.refetch(),
              loading: query.isFetching,
            }}
          />
        ) : (
          <SkeletonGroup label="Cargando formularios…">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-24 rounded-card" />
            ))}
          </SkeletonGroup>
        )
      ) : empty ? (
        <EmptyState
          icon={FileText}
          title="Todavía no hay formularios"
          description={
            canWrite
              ? 'Crea el primero con «Nuevo formulario» o parte de una plantilla.'
              : 'Cuando alguien con permiso de edición cree uno, lo verás aquí.'
          }
          action={canWrite && templates}
        />
      ) : (
        <>
          {query.isRefetchError && !query.isFetchNextPageError && (
            <Alert tone="error">No pudimos actualizar la lista. {errorMessage(query.error)}</Alert>
          )}
          <ul className="flex flex-col gap-3">
            {forms.map((form) => (
              <FormCard key={form.id} form={form} canWrite={canWrite} />
            ))}
          </ul>
          <p role="status" className="sr-only">
            {forms.length === 1 ? '1 formulario cargado' : `${forms.length} formularios cargados`}
          </p>
          {query.isFetchNextPageError && (
            <Alert tone="error">No pudimos cargar más. {errorMessage(query.error)}</Alert>
          )}
          {query.hasNextPage && (
            <Button
              variant="secondary"
              className="self-center"
              loading={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Cargar más
            </Button>
          )}
        </>
      )}
    </div>
  );
}
