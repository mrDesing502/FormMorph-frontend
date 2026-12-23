import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { EyeOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { previewSegmentOptions } from '@/api/segments';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import type { Condition, FieldDef } from '@/lib/form-schema';
import { MIN_GROUP } from '@/lib/stats';
import { segmentErrorMessage } from './errors';

export const PREVIEW_DELAY_MS = 400;

const NOT_ASKED: Condition = { all: [] };
const HIDDEN = `Oculto por privacidad: menos de ${MIN_GROUP} respuestas`;

/** Espera a que se deje de escribir; `undefined` (incompleta) se aplica al momento. */
function useDebounced(value: Condition | undefined) {
  const [debounced, setDebounced] = useState<Condition>();
  if (value === undefined && debounced !== undefined) setDebounced(undefined);
  useEffect(() => {
    if (value === undefined) return;
    const timer = setTimeout(() => setDebounced(value), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return value === undefined ? undefined : debounced;
}

export function PreviewCount({
  formId,
  version,
  fields,
  condition,
}: {
  formId: string;
  version: number;
  fields: readonly FieldDef[];
  /** `undefined` mientras no hay una condición completa: no se pide nada. */
  condition: Condition | undefined;
}) {
  const asked = useDebounced(condition);
  const query = useQuery({
    ...previewSegmentOptions(formId, asked ?? NOT_ASKED, version),
    enabled: asked !== undefined,
    placeholderData: keepPreviousData,
  });
  const { data } = query;
  const updating = asked !== condition || query.isFetching;
  const text =
    data &&
    (data.stats.suppressed
      ? HIDDEN
      : data.count === 1
        ? '1 respuesta cumple el filtro'
        : `${data.count.toLocaleString('es-GT')} respuestas cumplen el filtro`);

  // Solo se anuncia el resultado asentado, no cada paso intermedio.
  const [announced, setAnnounced] = useState('');
  const settled = condition === undefined ? '' : !updating && text ? text : announced;
  if (settled !== announced) setAnnounced(settled);

  return (
    <section
      aria-label="Vista previa del filtro"
      className="flex min-w-0 flex-col gap-2 rounded-card bg-muted p-4"
    >
      {condition === undefined ? (
        <p className="text-muted-foreground">Completa la condición para ver cuántas respuestas entran.</p>
      ) : query.isError && !updating ? (
        <>
          <Alert tone="error">
            No pudimos contar las respuestas. {segmentErrorMessage(query.error, fields)}
          </Alert>
          <Button variant="secondary" className="self-start" onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        </>
      ) : data ? (
        <>
          <p className="flex items-start gap-2 font-display text-xl font-semibold tabular-nums">
            {data.stats.suppressed && <EyeOff aria-hidden="true" className="mt-1 size-5 shrink-0" />}
            {text}
          </p>
          {updating && (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Spinner /> Actualizando…
            </p>
          )}
        </>
      ) : (
        <SkeletonGroup label="Contando respuestas…">
          <Skeleton className="h-8" />
        </SkeletonGroup>
      )}
      <p className="text-sm text-muted-foreground">
        El conteo es de la versión actual del formulario (versión {version}).
      </p>
      <p role="status" className="sr-only">
        {announced}
      </p>
    </section>
  );
}
