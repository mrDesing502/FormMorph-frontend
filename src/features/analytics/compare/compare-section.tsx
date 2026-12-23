import { useInfiniteQuery, useQueries, useQuery } from "@tanstack/react-query";
import { useEffect, useId } from "react";
import {
  comparableFields,
  MIN_VERSIONS,
  type VersionFields,
} from "@/features/analytics/compare/compare-model";
import { CompareResults } from "@/features/analytics/compare/compare-results";
import { useCompareParams } from "@/features/analytics/compare/use-compare-params";
import { VersionPicker } from "@/features/analytics/compare/version-picker";
import { errorMessage } from "@/api/errors";
import { formOptions, versionOptions, versionsOptions } from "@/api/forms";
import { ErrorState } from "@/components/error-state";
import { Alert } from "@/components/ui/alert";
import { SelectField } from "@/components/ui/select-field";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";

function Loading() {
  return (
    <SkeletonGroup label="Cargando la comparación…">
      <Skeleton className="h-11" />
      <Skeleton className="h-40" />
    </SkeletonGroup>
  );
}

function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <ErrorState
      title="No pudimos cargar las versiones"
      description={errorMessage(error)}
      action={{ onClick: retry }}
    />
  );
}

function Comparison({ formId }: { formId: string }) {
  const form = useQuery(formOptions(formId));
  const list = useInfiniteQuery(versionsOptions(formId));
  const {
    hasNextPage,
    isFetchingNextPage,
    isError: listFailed,
    fetchNextPage,
  } = list;

  // Se necesitan todas para validar las versiones que llegan por la URL.
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage && !listFailed) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, listFailed, fetchNextPage]);

  const published = (list.data?.pages.flatMap((page) => page.items) ?? [])
    .map((item) => item.version)
    .sort((a, b) => b - a);
  const complete = list.data !== undefined && !hasNextPage;
  const params = useCompareParams(complete ? published : []);

  const details = useQueries({
    queries: params.selected.map((version) => versionOptions(formId, version)),
  });

  const failed =
    form.error ?? list.error ?? details.find((query) => query.error)?.error;
  if (failed) {
    const retry = () => {
      void form.refetch();
      void list.refetch();
      for (const query of details) if (query.isError) void query.refetch();
    };
    return <LoadError error={failed} retry={retry} />;
  }
  if (!form.data || !complete) return <Loading />;
  if (published.length < MIN_VERSIONS) {
    return (
      <Alert title="Hace falta otra versión">
        {published.length === 0
          ? "Publica el formulario y, cuando publiques cambios, podrás comparar las dos versiones."
          : "Solo hay una versión publicada. Cuando publiques cambios, podrás compararlas aquí."}
      </Alert>
    );
  }

  const versions = details.flatMap((query): VersionFields[] =>
    query.data ? [query.data] : [],
  );
  const loaded = versions.length === params.selected.length;
  const fields = loaded ? comparableFields(versions) : [];
  const field =
    fields.find((item) => item.fieldKey === params.question) ?? fields[0];
  const badQuestion =
    loaded && params.question !== null && field?.fieldKey !== params.question;
  const enough = params.selected.length >= MIN_VERSIONS;

  return (
    <>
      {(params.ignored || (enough && badQuestion)) && (
        <Alert>
          Parte del enlace no era válida y la ajustamos. Revisa la pregunta y
          las versiones.
        </Alert>
      )}
      <VersionPicker
        versions={published}
        selected={params.selected}
        onChange={params.setSelected}
      />
      {!enough ? (
        <p role="status" className="text-muted-foreground">
          Elige al menos {MIN_VERSIONS} versiones para comparar.
        </p>
      ) : !loaded ? (
        <Loading />
      ) : !field ? (
        <p role="status" className="text-muted-foreground">
          Las versiones elegidas no tienen preguntas que se puedan comparar. Los
          datos sensibles no se analizan.
        </p>
      ) : (
        <>
          <SelectField
            label="Pregunta"
            value={field.fieldKey}
            onValueChange={params.setQuestion}
            options={fields.map(({ fieldKey, label }) => ({
              value: fieldKey,
              label,
            }))}
          />
          <CompareResults
            formId={formId}
            fieldKey={field.fieldKey}
            label={field.label}
            versions={versions}
            anonymous={form.data.anonymous}
          />
        </>
      )}
    </>
  );
}

export function CompareSection({ formId }: { formId: string }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id={titleId} className="text-lg">
          Comparar versiones
        </h2>
        <p className="text-sm text-muted-foreground">
          Se cuentan todas las respuestas de cada versión: los filtros de fechas
          de la página no se aplican aquí.
        </p>
      </div>
      <Comparison formId={formId} />
    </section>
  );
}
