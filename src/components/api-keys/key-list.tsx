import { KeyRound } from 'lucide-react';
import { errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { KeyCard } from './key-card';
import type { ApiKey } from './schema';

export type KeyListProps = {
  /** `undefined` mientras no llega la primera página. */
  keys: ApiKey[] | undefined;
  query: {
    error: unknown;
    isError: boolean;
    isFetching: boolean;
    isRefetchError: boolean;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    hasNextPage: boolean;
    refetch: () => unknown;
    fetchNextPage: () => unknown;
  };
  scopeLabels: Readonly<Record<string, string>>;
  emptyDescription: string;
  onRevoke: (id: string) => Promise<unknown>;
};

export function KeyList({ keys, query, scopeLabels, emptyDescription, onRevoke }: KeyListProps) {
  if (!keys) {
    return query.isError ? (
      <ErrorState
        title="No pudimos cargar las claves"
        description={errorMessage(query.error)}
        action={{ onClick: () => void query.refetch(), loading: query.isFetching }}
      />
    ) : (
      <SkeletonGroup label="Cargando claves…">
        {[0, 1].map((key) => (
          <Skeleton key={key} className="h-40 rounded-card" />
        ))}
      </SkeletonGroup>
    );
  }

  if (keys.length === 0) {
    return (
      <EmptyState icon={KeyRound} title="Todavía no hay claves" description={emptyDescription} />
    );
  }

  return (
    <>
      {query.isRefetchError && !query.isFetchNextPageError && (
        <Alert tone="error">No pudimos actualizar la lista. {errorMessage(query.error)}</Alert>
      )}
      <ul className="flex flex-col gap-3">
        {keys.map((apiKey) => (
          <KeyCard key={apiKey.id} apiKey={apiKey} scopeLabels={scopeLabels} onRevoke={onRevoke} />
        ))}
      </ul>
      <p role="status" className="sr-only">
        {keys.length === 1 ? '1 clave cargada' : `${keys.length} claves cargadas`}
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
