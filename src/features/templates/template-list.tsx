import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import { LayoutTemplate } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import type { Template } from './api';
import { TemplateCard } from './template-card';
import type { CloneState } from './use-clone';

type Query = UseInfiniteQueryResult<InfiniteData<{ items: Template[] }>>;

type Props = {
  query: Query;
  industry: string | undefined;
  clone: CloneState;
  onClearFilter: () => void;
};

const GRID = 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3';

export function TemplateList({ query, industry, clone, onClearFilter }: Props) {
  const templates = query.data?.pages.flatMap((page) => page.items);

  if (!templates) {
    return query.isError ? (
      <ErrorState
        title="No pudimos cargar las plantillas"
        description={errorMessage(query.error)}
        action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
      />
    ) : (
      <SkeletonGroup label="Cargando plantillas…" className={GRID}>
        {[0, 1, 2].map((key) => (
          <Skeleton key={key} className="h-48 rounded-card" />
        ))}
      </SkeletonGroup>
    );
  }

  // Con cursor pendiente la página puede quedar vacía sin que se hayan acabado.
  if (templates.length === 0 && !query.hasNextPage) {
    return industry ? (
      <EmptyState
        icon={LayoutTemplate}
        title="No hay plantillas de esta industria"
        description={`No encontramos plantillas de «${industry}».`}
        action={
          <Button variant="secondary" onClick={onClearFilter}>
            Quitar filtro
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={LayoutTemplate}
        title="Todavía no hay plantillas"
        description="Cuando publiquemos plantillas, las verás aquí."
      />
    );
  }

  return (
    <>
      {query.isRefetchError && !query.isFetchNextPageError && (
        <Alert tone="error">No pudimos actualizar la lista. {errorMessage(query.error)}</Alert>
      )}
      <ul className={GRID}>
        {templates.map((template) => (
          <TemplateCard key={template.id} template={template} clone={clone} />
        ))}
      </ul>
      <p role="status" className="sr-only">
        {templates.length === 1 ? '1 plantilla cargada' : `${templates.length} plantillas cargadas`}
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
  );
}
