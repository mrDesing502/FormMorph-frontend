import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { statsOptions } from '@/api/stats';
import { useResponseFilters } from '@/components/filters';
import { guatemalaDayEnd, guatemalaDayStart } from '@/lib/guatemala-time';
import type { Granularity } from '@/lib/stats';

const GRANULARITY_PARAM = 'agrupar';

/** `agrupar=dia|semana` en la URL; cualquier otro valor cuenta como día. */
export function useGranularity() {
  const [params, setParams] = useSearchParams();
  const granularity: Granularity = params.get(GRANULARITY_PARAM) === 'semana' ? 'week' : 'day';

  function setGranularity(value: Granularity) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value === 'week') next.set(GRANULARITY_PARAM, 'semana');
        else next.delete(GRANULARITY_PARAM);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  return { granularity, setGranularity };
}

/** Los filtros con los que se pidieron las cifras. */
export interface StatsView {
  version: number;
  desde: string;
  hasta: string;
  granularity: Granularity;
}

/**
 * `shown` describe las cifras que se ven, que mientras se actualiza no son las pedidas.
 * Solo se conservan cifras de la misma versión; el formulario lo separa la `key` de la pantalla.
 */
export function useAnalysisStats(formId: string, version: number) {
  const { desde, hasta, rangeError } = useResponseFilters();
  const { granularity } = useGranularity();
  const [settled, setSettled] = useState<StatsView>();

  // Con un rango inválido se sigue con lo último válido y no se pide nada.
  const last = settled?.version === version ? settled : undefined;
  const wanted = rangeError ? last : { version, desde, hasta, granularity };

  const options = statsOptions(
    formId,
    wanted && {
      version: wanted.version,
      from: guatemalaDayStart(wanted.desde) ?? undefined,
      to: guatemalaDayEnd(wanted.hasta) ?? undefined,
      granularity: wanted.granularity,
    },
  );
  const query = useQuery({
    ...options,
    enabled: !rangeError,
    placeholderData: (previous, previousQuery) =>
      (previousQuery?.queryKey[3] as { version?: number } | undefined)?.version === version
        ? previous
        : undefined,
  });

  const fresh = !rangeError && query.data !== undefined && !query.isPlaceholderData;
  if (
    fresh &&
    wanted &&
    (settled?.version !== wanted.version ||
      settled.desde !== wanted.desde ||
      settled.hasta !== wanted.hasta ||
      settled.granularity !== wanted.granularity)
  ) {
    setSettled(wanted);
  }

  return {
    query,
    stats: wanted ? query.data : undefined,
    shown: query.isPlaceholderData ? settled : wanted,
    /** Rango inválido desde el principio: no hay cifras que mostrar. */
    blocked: wanted === undefined,
  };
}
