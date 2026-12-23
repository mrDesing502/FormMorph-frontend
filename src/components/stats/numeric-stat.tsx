import { DistributionChart, type DistributionBin } from '@/components/charts/distribution-chart';
import { formatNumber } from '@/components/stats/format';
import { PrivacyNote } from '@/components/stats/hidden-value';
import type { FieldDef } from '@/lib/form-schema';
import type { NumericStat } from '@/lib/stats';

export type NumericField = Extract<FieldDef, { type: 'number' | 'scale' }>;
type Rows = NumericStat['distribution'];

/**
 * Rangos `[min, max)`, salvo el último, que incluye `max`.
 * En anónimos el último visible puede no ser el último real: su rótulo no afirma nada del extremo.
 */
function rangeBins(rows: Rows, anonymous: boolean): DistributionBin[] {
  return rows.map(({ min, max, count }, i) => {
    const short = min === max ? formatNumber(min) : `${formatNumber(min)}–${formatNumber(max)}`;
    const last = i === rows.length - 1;
    const label =
      min === max || (last && anonymous)
        ? short
        : `${formatNumber(min)} a ${last ? '' : 'menos de '}${formatNumber(max)}`;
    return { count, short, label };
  });
}

/** Todos los puntos de la escala: sin fila es 0, o desconocido si es anónimo. */
function scaleBins(
  field: Extract<FieldDef, { type: 'scale' }>,
  rows: Rows,
  anonymous: boolean,
): DistributionBin[] {
  const counts = new Map(rows.map((row) => [row.min, row.count]));
  return Array.from({ length: field.max - field.min + 1 }, (_, i) => {
    const value = field.min + i;
    return { label: formatNumber(value), count: counts.get(value) ?? (anonymous ? null : 0) };
  });
}

export function NumericStatView({
  field,
  stat,
  anonymous,
}: {
  field: NumericField;
  stat: NumericStat;
  anonymous: boolean;
}) {
  if (stat.avg === null) return <p className="text-muted-foreground">Sin respuestas</p>;

  const bins =
    field.type === 'scale'
      ? scaleBins(field, stat.distribution, anonymous)
      : rangeBins(stat.distribution, anonymous);

  return (
    <>
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="font-display text-3xl tabular-nums">{formatNumber(stat.avg)}</span>
        <span className="text-sm text-muted-foreground">promedio</span>
      </p>
      {stat.distribution.length === 0 ? (
        <PrivacyNote>La distribución está oculta por privacidad.</PrivacyNote>
      ) : (
        <>
          <DistributionChart
            name={field.label}
            column={field.type === 'scale' ? 'Valor' : 'Rango'}
            bins={bins}
          />
          {anonymous && field.type === 'number' && (
            <PrivacyNote>
              Los rangos con menos de 5 respuestas no aparecen: quedan ocultos por privacidad.
            </PrivacyNote>
          )}
        </>
      )}
    </>
  );
}
