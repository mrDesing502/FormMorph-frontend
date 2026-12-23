/** Estadísticas de un formulario. Replica `modules/analytics/service.ts` del backend. */
import { z } from 'zod';

const count = z.number().int().nonnegative();

export const choiceStatSchema = z.object({ counts: z.record(z.string(), count) });
export const numericStatSchema = z.object({
  avg: z.number().nullable(),
  distribution: z.array(z.object({ min: z.number(), max: z.number(), count })),
});
export const npsStatSchema = z.object({
  nps: z.number().nullable(),
  promoters: count,
  passives: count,
  detractors: count,
});
export const rateStatSchema = z.object({ answeredRate: z.number() });

export const fieldStatSchema = z.union([
  choiceStatSchema,
  numericStatSchema,
  npsStatSchema,
  rateStatSchema,
]);

export const formStatsSchema = z.object({
  total: count,
  /** `bucket` es `YYYY-MM-DD` en UTC. Faltan los días sin respuestas y, en anónimos, los ocultos. */
  trend: z.array(z.object({ bucket: z.string(), count })),
  /** Sin los campos sensibles ni, en anónimos, los que tienen un grupo demasiado pequeño. */
  fields: z.record(z.string(), fieldStatSchema),
  /** Anónimo con menos de 5 respuestas: `total` llega en 0, pero el dato real está oculto. */
  suppressed: z.literal(true).optional(),
});

export type ChoiceStat = z.infer<typeof choiceStatSchema>;
export type NumericStat = z.infer<typeof numericStatSchema>;
export type NpsStat = z.infer<typeof npsStatSchema>;
export type RateStat = z.infer<typeof rateStatSchema>;
export type FieldStat = z.infer<typeof fieldStatSchema>;
export type FormStats = z.infer<typeof formStatsSchema>;
export type Granularity = 'day' | 'week';

/** Grupo mínimo que el backend publica en un formulario anónimo. */
export const MIN_GROUP = 5;

/** Máximo de días o semanas que se rellenan para una gráfica. */
export const MAX_BUCKETS = 400;

/** `count: null` = oculto por privacidad (en anónimos puede ser de 0 a 4). Nunca es 0. */
export interface TrendPoint {
  bucket: string;
  count: number | null;
}

export interface TrendSeriesOptions {
  granularity: Granularity;
  anonymous: boolean;
  /**
   * `YYYY-MM-DD`. Amplían el rango que se rellena; un valor inválido se ignora.
   * Con `from` y sin `to`, el rango llega hasta hoy (UTC, como los `bucket`).
   */
  from?: string | undefined;
  to?: string | undefined;
  /** Para no pintar días futuros. */
  now?: Date;
}

const DAY_MS = 86_400_000;

/** Días desde 1970 de un `YYYY-MM-DD` válido. */
function dayNumber(day: string | undefined): number | undefined {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return undefined;
  const time = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== day) return undefined;
  return time / DAY_MS;
}

/** El 1 de enero de 1970 fue jueves. */
const mondayOf = (day: number) => day - ((((day + 3) % 7) + 7) % 7);

/**
 * Serie continua entre el primer y el último `bucket` (o `from`/`to`). Si no hay filas, queda vacía.
 * Los huecos valen 0, salvo en anónimos, donde no se sabe y quedan en `null`.
 * `truncated`: hay filas que quedaron fuera por el límite `MAX_BUCKETS`.
 */
export function trendSeries(
  trend: FormStats['trend'],
  { granularity, anonymous, from, to, now = new Date() }: TrendSeriesOptions,
): { points: TrendPoint[]; truncated: boolean } {
  const rows = new Map<number, number>();
  for (const { bucket, count } of trend) {
    const day = dayNumber(bucket);
    if (day !== undefined) rows.set(day, count);
  }
  if (rows.size === 0) return { points: [], truncated: false };

  const step = granularity === 'week' ? 7 : 1;
  const align = (day: number) => (granularity === 'week' ? mondayOf(day) : day);
  const days = [...rows.keys()].sort((a, b) => a - b);
  const first = days[0] as number;
  const last = days[days.length - 1] as number;
  const low = dayNumber(from);
  const high = dayNumber(to);
  const today = Math.floor(now.getTime() / DAY_MS);

  // Sin `to`, un periodo con inicio sigue abierto.
  const until = high ?? (low === undefined ? undefined : today);
  const dataEnd = high === undefined && low !== undefined ? Math.max(last, align(today)) : last;

  let start = low === undefined ? first : Math.min(first, align(low));
  let end = until === undefined ? last : Math.max(last, align(Math.min(until, today)));
  const size = () => Math.floor((end - start) / step) + 1;
  if (size() > MAX_BUCKETS) [start, end] = [first, dataEnd];
  const truncated = size() > MAX_BUCKETS;
  if (truncated) start = end - (MAX_BUCKETS - 1) * step;

  const points = Array.from({ length: size() }, (_, i): TrendPoint => {
    const day = start + i * step;
    return {
      bucket: new Date(day * DAY_MS).toISOString().slice(0, 10),
      count: rows.get(day) ?? (anonymous ? null : 0),
    };
  });
  return { points, truncated };
}
