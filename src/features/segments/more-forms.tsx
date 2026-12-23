import { errorMessage } from '@/api/errors';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { AllForms } from './use-all-forms';

/** Error y «Cargar más» de la lista de formularios que alimenta un selector. */
export function MoreForms({ query }: { query: AllForms['query'] }) {
  return (
    <>
      {query.isError && (
        <Alert tone="error">
          No pudimos cargar los formularios. {errorMessage(query.error)}{' '}
          <Button
            variant="secondary"
            size="sm"
            loading={query.isFetching}
            onClick={() => void (query.data ? query.fetchNextPage() : query.refetch())}
          >
            Reintentar
          </Button>
        </Alert>
      )}
      {query.hasNextPage && !query.isError && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          loading={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Cargar más formularios
        </Button>
      )}
    </>
  );
}
