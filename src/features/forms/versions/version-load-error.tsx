import { FileQuestion } from 'lucide-react';
import { Link } from 'react-router';
import { ApiError, errorMessage } from '@/api/errors';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { buttonVariants } from '@/components/ui/button-variants';

export function VersionLoadError({
  version,
  error,
  retrying,
  onRetry,
}: {
  version: number;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
}) {
  if (error instanceof ApiError && error.code === 'NOT_FOUND') {
    return (
      <EmptyState
        icon={FileQuestion}
        title={`La versión ${version} no existe`}
        description="Revisa la dirección o elige otra versión del historial."
        action={
          <Link to={{ search: '' }} className={buttonVariants({ variant: 'secondary' })}>
            Ir a lo más reciente
          </Link>
        }
      />
    );
  }
  return (
    <ErrorState
      title={`No pudimos cargar la versión ${version}`}
      description={errorMessage(error)}
      action={{ onClick: onRetry, loading: retrying }}
    />
  );
}
