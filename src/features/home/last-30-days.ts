import type { StatsParams } from '@/api/stats';
import { guatemalaDayEnd, guatemalaDayStart, isoToGuatemalaInput } from '@/lib/guatemala-time';

const DAY_MS = 86_400_000;

/** Hoy y los 29 días anteriores, en días de Guatemala. */
export function last30Days(now: Date = new Date()) {
  const today = isoToGuatemalaInput(now.toISOString()).slice(0, 10);
  const first = new Date(Date.parse(`${today}T00:00:00Z`) - 29 * DAY_MS).toISOString().slice(0, 10);
  const params: StatsParams = {
    from: guatemalaDayStart(first) as string,
    to: guatemalaDayEnd(today) as string,
    granularity: 'day',
  };
  return { first, today, params };
}

export type Period = ReturnType<typeof last30Days>;
