import { useQuery } from "@tanstack/react-query";
import {
  compareGroups,
  type VersionFields,
} from "@/features/analytics/compare/compare-model";
import { CompareTable } from "@/features/analytics/compare/compare-table";
import { ApiError, errorMessage } from "@/api/errors";
import { compareOptions } from "@/api/stats";
import { ErrorState } from "@/components/error-state";
import { PrivacyNote } from "@/components/stats/hidden-value";
import { Alert } from "@/components/ui/alert";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

const ERROR_TITLES: Record<string, string> = {
  FIELD_NOT_FOUND: "No encontramos esa pregunta",
  VERSION_NOT_FOUND: "No encontramos una de las versiones",
};

export function CompareResults({
  formId,
  fieldKey,
  label,
  versions,
  anonymous,
}: {
  formId: string;
  fieldKey: string;
  label: string;
  versions: readonly VersionFields[];
  anonymous: boolean;
}) {
  const query = useQuery(
    compareOptions(
      formId,
      fieldKey,
      versions.map((item) => item.version),
    ),
  );

  if (query.isPending) {
    return (
      <SkeletonGroup label="Comparando versiones…">
        <Skeleton className="h-40" />
      </SkeletonGroup>
    );
  }
  if (query.isError) {
    const code = query.error instanceof ApiError ? query.error.code : "";
    return (
      <ErrorState
        title={ERROR_TITLES[code] ?? "No pudimos comparar las versiones"}
        description={errorMessage(query.error)}
        action={{
          onClick: () => void query.refetch(),
          loading: query.isFetching,
        }}
      />
    );
  }

  const groups = compareGroups(fieldKey, versions, query.data, anonymous);
  const changed = groups.length > 1;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {changed && (
        <Alert tone="warning" title="La pregunta cambió de tipo">
          Cada tipo se muestra en su propia tabla: sus resultados no se pueden
          comparar entre sí.
        </Alert>
      )}
      {groups.map((group) => (
        <CompareTable
          key={group.type}
          group={group}
          label={label}
          showType={changed}
        />
      ))}
      {groups.some((group) => group.type === "multi_choice") && (
        <p className="text-sm text-muted-foreground">
          Se puede elegir varias opciones: los porcentajes pueden sumar más de
          100.
        </p>
      )}
      {anonymous && (
        <PrivacyNote>
          En formularios anónimos no se muestran grupos de menos de 5
          respuestas. Un dato oculto no es cero.
        </PrivacyNote>
      )}
    </div>
  );
}
