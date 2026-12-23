import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ApiError, errorMessage } from "@/api/errors";
import { formOptions, versionsOptions } from "@/api/forms";
import { ErrorState } from "@/components/error-state";
import { ResponseFilters, useResponseFilters } from "@/components/filters";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { responsesListOptions } from "./api";
import { ExportButton } from "./export/export-button";
import { NoResponses, NoResults } from "./list/empty";
import { ResponseList } from "./list/response-list";
import { useVersionFields } from "./list/use-version-fields";
import { NotFoundState } from "./not-found";

const loading = (
  <SkeletonGroup label="Cargando respuestas…">
    {[0, 1, 2].map((key) => (
      <Skeleton key={key} className="h-28 rounded-card" />
    ))}
  </SkeletonGroup>
);

export function Component() {
  const { id = "" } = useParams();
  const filters = useResponseFilters();
  const form = useQuery(formOptions(id));
  const versions = useInfiniteQuery(versionsOptions(id));
  // Con el rango invertido no hay fechas que mandar: la consulta traería todo.
  const query = useInfiniteQuery({
    ...responsesListOptions(id, filters.query),
    enabled: !filters.rangeError,
  });
  const responses = query.data?.pages.flatMap((page) => page.items);
  const labels = useVersionFields(
    id,
    responses?.map((response) => response.version) ?? [],
  );
  const published = form.data?.currentVersion !== 0;

  function content() {
    if (filters.rangeError) {
      return (
        <Alert tone="warning">
          <p className="font-semibold">Corrige las fechas</p>
          <p>Mientras «hasta» sea anterior a «desde» no mostramos respuestas.</p>
        </Alert>
      );
    }
    if (!responses) {
      if (!query.isError) return loading;
      if (query.error instanceof ApiError && query.error.code === "NOT_FOUND") {
        return <NotFoundState title="No encontramos este formulario" />;
      }
      return (
        <ErrorState
          title="No pudimos cargar las respuestas"
          description={errorMessage(query.error)}
          action={{
            onClick: () => void query.refetch(),
            loading: query.isFetching,
          }}
        />
      );
    }

    if (responses.length === 0 && !query.hasNextPage) {
      if (filters.hasFilters) return <NoResults onClear={filters.clear} />;
      // Sin el formulario no se sabe si está publicado.
      if (form.isPending) return loading;
      return <NoResponses formId={id} published={published} />;
    }

    return (
      <>
        {query.isRefetchError && !query.isFetchNextPageError && (
          <Alert tone="error">
            No pudimos actualizar la lista. {errorMessage(query.error)}
          </Alert>
        )}
        {labels.failed && (
          <Alert tone="info">
            <p>
              No pudimos cargar las preguntas de alguna versión: verás los datos
              sin sus nombres.
            </p>
            <Button
              variant="secondary"
              size="sm"
              loading={labels.retrying}
              onClick={labels.retry}
            >
              Reintentar
            </Button>
          </Alert>
        )}
        <ResponseList responses={responses} fields={labels.fields} />
        <p role="status" className="sr-only">
          {responses.length === 1
            ? "1 respuesta cargada"
            : `${responses.length} respuestas cargadas`}
        </p>
        {query.isFetchNextPageError && (
          <Alert tone="error">
            No pudimos cargar más. {errorMessage(query.error)}
          </Alert>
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

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl">Respuestas</h1>
        <ExportButton formId={id} />
      </div>
      {form.data && (
        <p className="wrap-anywhere text-muted-foreground">{form.data.title}</p>
      )}
      {/* Sin publicar no hay nada que filtrar. */}
      {(published || filters.hasFilters) && (
        <ResponseFilters
          versions={
            versions.data?.pages.flatMap((page) =>
              page.items.map((v) => v.version),
            ) ?? []
          }
          defaultVersionLabel="Todas las versiones"
          loadingVersions={versions.isPending}
        />
      )}
      {versions.hasNextPage && (
        <Button
          variant="ghost"
          size="sm"
          className="self-start"
          loading={versions.isFetchingNextPage}
          onClick={() => void versions.fetchNextPage()}
        >
          Mostrar versiones anteriores
        </Button>
      )}
      {content()}
    </div>
  );
}
