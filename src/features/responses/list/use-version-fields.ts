import { useQueries } from "@tanstack/react-query";
import { versionOptions } from "@/api/forms";
import type { FieldDef } from "@/lib/form-schema";

/** Una consulta por versión presente: cada respuesta se lee con la suya. */
export function useVersionFields(formId: string, versions: readonly number[]) {
  const unique = [...new Set(versions)].sort((a, b) => a - b);
  const results = useQueries({
    queries: unique.map((v) => versionOptions(formId, v)),
  });
  const fields = new Map<number, readonly FieldDef[]>();
  results.forEach((result, index) => {
    const version = unique[index];
    if (version !== undefined && result.data)
      fields.set(version, result.data.fields);
  });
  const failed = results.filter((result) => result.isError);
  return {
    fields,
    failed: failed.length > 0,
    retrying: failed.some((result) => result.isFetching),
    retry: () => failed.forEach((result) => void result.refetch()),
  };
}
