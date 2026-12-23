import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import { ApiError, errorMessage } from "@/api/errors";
import { ErrorState } from "@/components/error-state";
import { Skeleton, SkeletonGroup } from "@/components/ui/skeleton";
import { responseOptions } from "./api";
import { ResponseDetail } from "./detail/response-detail";
import { NotFoundState } from "./not-found";

export function Component() {
  const { id = "" } = useParams();
  const query = useQuery(responseOptions(id));

  // La `key` descarta lo revelado al pasar a otra respuesta.
  if (query.data)
    return <ResponseDetail key={query.data.id} response={query.data} />;

  if (!query.isError) {
    return (
      <SkeletonGroup label="Cargando respuesta…">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 rounded-card" />
      </SkeletonGroup>
    );
  }
  if (query.error instanceof ApiError && query.error.code === "NOT_FOUND") {
    return <NotFoundState titleAs="h1" title="No encontramos esta respuesta" />;
  }
  return (
    <>
      <h1 className="text-2xl">Respuesta</h1>
      <ErrorState
        title="No pudimos cargar la respuesta"
        description={errorMessage(query.error)}
        action={{
          onClick: () => void query.refetch(),
          loading: query.isFetching,
        }}
      />
    </>
  );
}
