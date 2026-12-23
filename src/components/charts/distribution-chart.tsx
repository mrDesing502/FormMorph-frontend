import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFrame } from '@/components/charts/chart-frame';
import { AXIS_PROPS, GRID_PROPS, INITIAL_SIZE } from '@/components/charts/chart-theme';
import { ChartTooltip } from '@/components/charts/chart-tooltip';
import { HiddenValue } from '@/components/stats/hidden-value';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

/** `count: null` = oculto por privacidad. */
export interface DistributionBin {
  label: string;
  /** Versión corta para el eje. */
  short?: string;
  count: number | null;
}

export function DistributionChart({
  name,
  column,
  bins,
}: {
  name: string;
  /** Encabezado de la primera columna: «Valor» o «Rango». */
  column: string;
  bins: DistributionBin[];
}) {
  // El asterisco evita que un valor oculto se lea como una barra en cero.
  const data = bins.map((bin) => ({
    ...bin,
    tick: `${bin.short ?? bin.label}${bin.count === null ? '*' : ''}`,
  }));
  const hasHidden = bins.some((bin) => bin.count === null);

  return (
    <ChartFrame
      name={name}
      chart={
        <div className="flex flex-col gap-1">
          <div
            role="img"
            aria-label={`Gráfica: ${name}. Usa «Ver tabla» para leer los datos.`}
            className="h-48 w-full min-w-0"
          >
            <ResponsiveContainer width="100%" height="100%" initialDimension={INITIAL_SIZE}>
              <BarChart
                data={data}
                accessibilityLayer={false}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid {...GRID_PROPS} />
                <XAxis {...AXIS_PROPS} dataKey="tick" minTickGap={4} />
                <YAxis {...AXIS_PROPS} allowDecimals={false} width={40} />
                <Tooltip
                  cursor={{ fill: 'var(--muted)' }}
                  isAnimationActive={false}
                  content={({ active, payload }) => {
                    const bin = payload?.[0]?.payload as DistributionBin | undefined;
                    return active && bin && bin.count !== null ? (
                      <ChartTooltip title={bin.label} value={`${bin.count} respuestas`} />
                    ) : null;
                  }}
                />
                <Bar
                  dataKey="count"
                  fill="var(--chart-2)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={64}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {hasHidden && (
            <p className="text-xs text-muted-foreground">* Oculto por privacidad (no es cero).</p>
          )}
        </div>
      }
      table={
        <Table caption={name} captionHidden>
          <TableHeader>
            <TableRow>
              <TableHead>{column}</TableHead>
              <TableHead>Respuestas</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bins.map((bin) => (
              <TableRow key={bin.label}>
                <TableCell>{bin.label}</TableCell>
                <TableCell>{bin.count ?? <HiddenValue />}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      }
    />
  );
}
