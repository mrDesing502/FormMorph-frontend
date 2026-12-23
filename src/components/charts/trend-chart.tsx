import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChartFrame } from '@/components/charts/chart-frame';
import { AXIS_PROPS, GRID_PROPS, INITIAL_SIZE } from '@/components/charts/chart-theme';
import { ChartTooltip } from '@/components/charts/chart-tooltip';
import { formatUtcDay, formatUtcDayShort } from '@/components/charts/format-day';
import { HiddenValue, PrivacyNote } from '@/components/stats/hidden-value';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { MAX_BUCKETS, trendSeries, type FormStats, type Granularity } from '@/lib/stats';

export interface TrendChartProps {
  trend: FormStats['trend'];
  granularity: Granularity;
  anonymous: boolean;
  from?: string | undefined;
  to?: string | undefined;
}

const DOT = { r: 3, fill: 'var(--chart-2)', stroke: 'var(--chart-2)' };
/** Con muchos puntos, los marcadores tapan la línea. */
const MAX_DOTS = 45;

export function TrendChart({ trend, granularity, anonymous, from, to }: TrendChartProps) {
  const { points, truncated } = trendSeries(trend, { granularity, anonymous, from, to });
  const week = granularity === 'week';
  const unit = week ? 'Semana' : 'Día';
  const name = week ? 'Respuestas por semana' : 'Respuestas por día';
  const title = (bucket: string) => `${week ? 'Semana del ' : ''}${formatUtcDay(bucket)}`;
  // En anónimos un punto suelto entre huecos solo se ve con marcador.
  const dots = anonymous || points.length <= MAX_DOTS ? DOT : false;

  if (points.length === 0) {
    return anonymous ? (
      <PrivacyNote>
        Los datos por {week ? 'semana' : 'día'} están ocultos por privacidad: ningún periodo para
        mostrar llega a 5 respuestas.
      </PrivacyNote>
    ) : (
      <p className="text-muted-foreground">Sin respuestas en este periodo.</p>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <ChartFrame
        name={name}
        chart={
          <div
            role="img"
            aria-label={`Gráfica: ${name.toLowerCase()}. Usa «Ver tabla» para leer los datos.`}
            className="h-56 w-full min-w-0"
          >
            <ResponsiveContainer width="100%" height="100%" initialDimension={INITIAL_SIZE}>
              <LineChart
                data={points}
                accessibilityLayer={false}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid {...GRID_PROPS} />
                <XAxis
                  {...AXIS_PROPS}
                  dataKey="bucket"
                  tickFormatter={formatUtcDayShort}
                  minTickGap={24}
                  padding={{ left: 8, right: 8 }}
                />
                <YAxis {...AXIS_PROPS} allowDecimals={false} width={40} />
                <Tooltip
                  cursor={{ stroke: 'var(--control-border)' }}
                  isAnimationActive={false}
                  content={({ active, payload }) => {
                    const point = payload?.[0]?.payload as (typeof points)[number] | undefined;
                    return active && point && point.count !== null ? (
                      <ChartTooltip title={title(point.bucket)} value={`${point.count} respuestas`} />
                    ) : null;
                  }}
                />
                <Line
                  dataKey="count"
                  type="linear"
                  stroke="var(--chart-2)"
                  strokeWidth={2}
                  dot={dots}
                  activeDot={{ ...DOT, r: 5 }}
                  connectNulls={false}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        }
        table={
          <Table caption={name} captionHidden>
            <TableHeader>
              <TableRow>
                <TableHead>{unit}</TableHead>
                <TableHead>Respuestas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {points.map((point) => (
                <TableRow key={point.bucket}>
                  <TableCell>{title(point.bucket)}</TableCell>
                  <TableCell>{point.count ?? <HiddenValue />}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        }
      />
      {anonymous && (
        <PrivacyNote>
          Los huecos no son ceros: se ocultan por privacidad los periodos con menos de 5 respuestas.
        </PrivacyNote>
      )}
      {truncated && (
        <p className="text-sm text-muted-foreground">
          El rango es muy largo: la gráfica solo muestra{' '}
          {week ? `las últimas ${MAX_BUCKETS} semanas` : `los últimos ${MAX_BUCKETS} días`}. Acota las
          fechas{week ? '' : ' o agrupa por semana'} para ver el resto.
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        {week
          ? 'Cada semana empieza el domingo a las 6:00 p. m. de Guatemala.'
          : 'El día cambia a las 6:00 p. m. de Guatemala: lo que llega después cuenta para el día siguiente.'}
      </p>
    </div>
  );
}
