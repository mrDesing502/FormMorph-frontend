import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Filter } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import { formOptions } from '@/api/forms';
import { segmentsListOptions } from '@/api/segments';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { MoreForms } from './more-forms';
import { SegmentCard } from './segment-card';
import { useAllForms } from './use-all-forms';

const ALL = 'todos';

function FormFilter({
  value,
  onChange,
}: {
  value: string | undefined;
  onChange: (formId: string | undefined) => void;
}) {
  const { query, forms = [] } = useAllForms();
  const options = forms
    .filter((form) => form.currentVersion > 0)
    .map((form) => ({ value: form.id, label: form.title }));
  // El de la URL puede estar en una página de formularios aún sin cargar.
  const unknown = value !== undefined && !options.some((option) => option.value === value);
  const selected = useQuery({ ...formOptions(value ?? ''), enabled: unknown });

  return (
    <div className="flex min-w-0 flex-col gap-2 sm:max-w-md">
      <SelectField
        label="Filtrar por formulario"
        value={value ?? ALL}
        onValueChange={(next) => onChange(next === ALL ? undefined : next)}
        options={[
          { value: ALL, label: 'Todos los formularios' },
          ...options,
          ...(unknown ? [{ value, label: selected.data?.title ?? 'Formulario elegido' }] : []),
        ]}
      />
      <MoreForms query={query} />
    </div>
  );
}

export function SegmentList({
  formId,
  onFilter,
}: {
  formId: string | undefined;
  onFilter: (formId: string | undefined) => void;
}) {
  const canCreate = useCan()('segments.create');
  const query = useInfiniteQuery(segmentsListOptions(formId));
  const segments = query.data?.pages.flatMap((page) => page.items);

  return (
    <section aria-label="Segmentos guardados" className="flex min-w-0 flex-col gap-3">
      <FormFilter value={formId} onChange={onFilter} />
      {!segments ? (
        query.isError ? (
          <ErrorState
            title="No pudimos cargar los segmentos"
            description={errorMessage(query.error)}
            action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
          />
        ) : (
          <SkeletonGroup label="Cargando segmentos…">
            {[0, 1, 2].map((key) => (
              <Skeleton key={key} className="h-28 rounded-card" />
            ))}
          </SkeletonGroup>
        )
      ) : segments.length === 0 ? (
        <EmptyState
          icon={Filter}
          title={formId ? 'Este formulario no tiene segmentos' : 'Todavía no hay segmentos'}
          description={
            canCreate
              ? 'Un segmento es un filtro guardado de respuestas. Crea el primero con «Nuevo segmento».'
              : 'Un segmento es un filtro guardado de respuestas. Cuando alguien con permiso de edición guarde uno, lo verás aquí.'
          }
          action={
            formId && (
              <Button variant="secondary" onClick={() => onFilter(undefined)}>
                Ver todos
              </Button>
            )
          }
        />
      ) : (
        <>
          {query.isRefetchError && !query.isFetchNextPageError && (
            <Alert tone="error">No pudimos actualizar la lista. {errorMessage(query.error)}</Alert>
          )}
          <ul className="flex flex-col gap-3">
            {segments.map((segment) => (
              <SegmentCard key={segment.id} segment={segment} />
            ))}
          </ul>
          <p role="status" className="sr-only">
            {segments.length === 1 ? '1 segmento cargado' : `${segments.length} segmentos cargados`}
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
    </section>
  );
}
