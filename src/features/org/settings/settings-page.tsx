import { useQuery } from '@tanstack/react-query';
import { errorMessage } from '@/api/errors';
import { ErrorState } from '@/components/error-state';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { EraseSection } from './erase-section';
import { orgOptions } from './org-api';
import { OrgSummary } from './org-summary';
import { RetentionForm } from './retention-form';

export function Component() {
  const can = useCan();
  const { data: org, error, refetch, isFetching } = useQuery(orgOptions);

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 className="text-2xl">Ajustes</h1>
      {org ? (
        <>
          <OrgSummary org={org} />
          {can('org.settings') && <RetentionForm saved={org.retentionDays} />}
          {can('responses.erase') && <EraseSection />}
        </>
      ) : error ? (
        <ErrorState
          description={errorMessage(error)}
          action={{ onClick: () => void refetch(), loading: isFetching }}
        />
      ) : (
        <SkeletonGroup label="Cargando ajustes…">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-11" />
        </SkeletonGroup>
      )}
    </div>
  );
}
