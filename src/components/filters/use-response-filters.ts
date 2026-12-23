import { useLayoutEffect, useRef } from 'react';
import { useSearchParams } from 'react-router';
import { guatemalaDayEnd, guatemalaDayStart } from '@/lib/guatemala-time';

const VERSION = /^[1-9]\d{0,8}$/;
type Key = 'version' | 'desde' | 'hasta';

/** Una fecha completa: mientras se teclea el año, el input date entrega 0002, 0020, 0202… */
export function isFilterDay(value: string): boolean {
  const year = Number(value.slice(0, 4));
  return year >= 2000 && year <= 2100 && guatemalaDayStart(value) !== null;
}

/** Filtros de Análisis y Respuestas, guardados en la URL. Las fechas son días de Guatemala. */
export function useResponseFilters() {
  const [params, setParams] = useSearchParams();
  // `setParams(fn)` no encola: dos cambios antes de renderizar partirían de la misma URL.
  const latest = useRef(params);
  useLayoutEffect(() => {
    latest.current = params;
  }, [params]);

  const rawVersion = params.get('version') ?? '';
  const version = VERSION.test(rawVersion) ? Number(rawVersion) : undefined;
  const day = (key: Key) => {
    const value = params.get(key) ?? '';
    return isFilterDay(value) ? value : '';
  };
  const desde = day('desde');
  const hasta = day('hasta');
  const rangeError =
    desde && hasta && desde > hasta
      ? 'La fecha «hasta» no puede ser anterior a «desde».'
      : undefined;
  const from = rangeError ? undefined : (guatemalaDayStart(desde) ?? undefined);
  const to = rangeError ? undefined : (guatemalaDayEnd(hasta) ?? undefined);

  function update(changes: Partial<Record<Key, string>>) {
    const next = new URLSearchParams(latest.current);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    latest.current = next;
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return {
    version,
    desde,
    hasta,
    rangeError,
    /** Listo para la API: solo lo válido. */
    query: { version, from, to },
    hasFilters: version !== undefined || desde !== '' || hasta !== '',
    setVersion: (value: number | undefined) => update({ version: value?.toString() ?? '' }),
    setDesde: (value: string) => update({ desde: value }),
    setHasta: (value: string) => update({ hasta: value }),
    clear: () => update({ version: '', desde: '', hasta: '' }),
  };
}
