import type { LucideIcon } from 'lucide-react';
import { ChartFrame } from '@/components/charts/chart-frame';
import { HiddenValue } from '@/components/stats/hidden-value';
import { formatPercent } from '@/components/stats/format';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/cn';

/** `count: null` = oculto por privacidad: sin barra, sin número y sin porcentaje. */
export interface BarItem {
  label: string;
  count: number | null;
  icon?: LucideIcon;
  barClass?: string;
}

/** Barras horizontales en HTML: el texto se ajusta a 375 px sin recortar etiquetas. */
export function BarList({
  name,
  column,
  items,
  whole,
}: {
  name: string;
  column: string;
  items: BarItem[];
  /** Base de los porcentajes. */
  whole: number;
}) {
  return (
    <ChartFrame
      name={name}
      chart={
        <ul className="flex flex-col gap-3">
          {items.map(({ label, count, icon: Icon, barClass = 'bg-chart-1' }) => (
            <li key={label} className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
                <span className="flex min-w-0 items-center gap-2 wrap-anywhere">
                  {Icon && <Icon aria-hidden="true" className="size-4 shrink-0" />}
                  {label}
                </span>
                {count === null ? (
                  <HiddenValue />
                ) : (
                  <span className="font-semibold tabular-nums">
                    {count} · {formatPercent(count, whole)}
                  </span>
                )}
              </div>
              {count !== null && (
                <div aria-hidden="true" className="h-3 overflow-hidden rounded-control bg-muted">
                  <div
                    className={cn('h-full', barClass)}
                    style={{ width: `${whole > 0 ? Math.min(100, (count / whole) * 100) : 0}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      }
      table={
        <Table caption={name} captionHidden>
          <TableHeader>
            <TableRow>
              <TableHead>{column}</TableHead>
              <TableHead>Respuestas</TableHead>
              <TableHead>Porcentaje</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map(({ label, count }) => (
              <TableRow key={label}>
                <TableCell className="wrap-anywhere">{label}</TableCell>
                {count === null ? (
                  <TableCell colSpan={2}>
                    <HiddenValue />
                  </TableCell>
                ) : (
                  <>
                    <TableCell>{count}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatPercent(count, whole)}</TableCell>
                  </>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      }
    />
  );
}
