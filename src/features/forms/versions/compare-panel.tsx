import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { diffVersions } from '@/lib/version-diff';
import { versionOptions } from '../api';
import { DiffView } from './diff-view';
import { compareSearch } from './selection';
import { VersionLoadError } from './version-load-error';

export function ComparePanel({
  formId,
  a,
  b,
  latest,
}: {
  formId: string;
  a: number;
  b: number;
  latest: number;
}) {
  const [, setSearchParams] = useSearchParams();
  // Siempre de la más antigua a la más nueva, se elijan en el orden que sea.
  const [from, to] = a < b ? [a, b] : [b, a];
  const older = useQuery(versionOptions(formId, from));
  const newer = useQuery(versionOptions(formId, to));

  // Los números son consecutivos: no hace falta cargar todo el historial para elegir.
  const numbers = Array.from({ length: latest }, (_, index) => latest - index);
  const options = (other: number) =>
    numbers.map((number) => ({
      value: String(number),
      label: `Versión ${number}`,
      disabled: number === other,
    }));
  const choose = (nextA: number, nextB: number) =>
    setSearchParams(compareSearch(nextA, nextB), { replace: true });

  const failed = older.isError ? older : newer.isError ? newer : null;

  return (
    <>
      <h2 className="text-xl">
        Cambios de la versión {from} a la {to}
      </h2>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField
          label="Comparar la"
          value={String(a)}
          onValueChange={(value) => choose(Number(value), b)}
          options={options(b)}
        />
        <SelectField
          label="Con la"
          value={String(b)}
          onValueChange={(value) => choose(a, Number(value))}
          options={options(a)}
        />
      </div>
      {older.data && newer.data ? (
        <DiffView
          diff={diffVersions(older.data, newer.data)}
          fields={{ before: older.data.fields, after: newer.data.fields }}
        />
      ) : failed ? (
        <VersionLoadError
          version={failed === older ? from : to}
          error={failed.error}
          retrying={failed.isFetching}
          onRetry={() => void failed.refetch()}
        />
      ) : (
        <SkeletonGroup label="Comparando versiones…">
          {[0, 1].map((key) => (
            <Skeleton key={key} className="h-24 rounded-card" />
          ))}
        </SkeletonGroup>
      )}
    </>
  );
}
