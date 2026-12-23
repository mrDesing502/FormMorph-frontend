import { Inbox, SearchX } from 'lucide-react';
import { Link } from 'react-router';
import type { StatsView } from './use-analysis-stats';
import { TrendChart } from '@/components/charts/trend-chart';
import { EmptyState } from '@/components/empty-state';
import { FieldStatCard } from '@/components/stats/field-stat-card';
import { PrivacyNote } from '@/components/stats/hidden-value';
import { SuppressedState } from '@/components/stats/suppressed-state';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import type { FieldDef } from '@/lib/form-schema';
import type { FormStats } from '@/lib/stats';

export interface AnalysisResultsProps {
  formId: string;
  stats: FormStats;
  /** Los de la misma versión que `stats`. */
  fields: readonly FieldDef[];
  anonymous: boolean;
  shown: StatsView;
  oldVersion: boolean;
  onClear: () => void;
}

const count = new Intl.NumberFormat('es-GT');

export function AnalysisResults({
  formId,
  stats,
  fields,
  anonymous,
  shown,
  oldVersion,
  onClear,
}: AnalysisResultsProps) {
  const dated = shown.desde !== '' || shown.hasta !== '';
  const clear = (
    <Button variant="secondary" onClick={onClear}>
      Ver todo de la versión actual
    </Button>
  );

  if (stats.suppressed) {
    return <SuppressedState action={dated || oldVersion ? clear : undefined} />;
  }

  if (stats.total === 0) {
    const share = (
      <Link
        to={`/app/formularios/${encodeURIComponent(formId)}/compartir`}
        className={buttonVariants({ variant: 'secondary' })}
      >
        Ir a compartir
      </Link>
    );
    // Publicar otra versión no borra las respuestas de las anteriores.
    if (!dated && shown.version > 1) {
      return (
        <EmptyState
          icon={oldVersion ? SearchX : Inbox}
          title={`La versión ${shown.version} aún no tiene respuestas`}
          description="Puede haber respuestas en otra versión: elige otra en el filtro «Versión»."
          action={oldVersion ? clear : share}
        />
      );
    }
    return dated || oldVersion ? (
      <EmptyState
        icon={SearchX}
        title="Sin resultados con estos filtros"
        description={
          dated
            ? 'No hay respuestas en esas fechas. Prueba con un periodo más amplio.'
            : `La versión ${shown.version} no tiene respuestas.`
        }
        action={clear}
      />
    ) : (
      <EmptyState
        icon={Inbox}
        title="Aún no hay respuestas"
        description="Comparte el formulario para empezar a recibirlas."
        action={share}
      />
    );
  }

  const questions = fields.filter((field) => !field.sensitive);
  const sensitive = fields.filter((field) => field.sensitive);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div className="grid min-w-0 gap-4 lg:grid-cols-4">
        <section className="elevation-rest flex min-w-0 flex-col gap-2 rounded-card border p-4">
          <h2 className="text-lg">Total de respuestas</h2>
          <p className="font-display text-5xl tabular-nums">{count.format(stats.total)}</p>
        </section>
        <section className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border p-4 lg:col-span-3">
          <h2 className="text-lg">Respuestas en el tiempo</h2>
          <TrendChart
            trend={stats.trend}
            granularity={shown.granularity}
            anonymous={anonymous}
            from={shown.desde || undefined}
            to={shown.hasta || undefined}
          />
        </section>
      </div>

      <section className="flex min-w-0 flex-col gap-3">
        <h2 className="text-xl">Por pregunta</h2>
        <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
          {questions.map((field) => (
            // Una tarjeta impar al final ocupa las dos columnas.
            <div key={field.fieldKey} className="min-w-0 lg:last:odd:col-span-2">
              <FieldStatCard
                field={field}
                stat={
                  // `hasOwn`: una clave puede llamarse «constructor».
                  Object.hasOwn(stats.fields, field.fieldKey)
                    ? stats.fields[field.fieldKey]
                    : undefined
                }
                anonymous={anonymous}
                total={stats.total}
              />
            </div>
          ))}
        </div>
        {sensitive.length > 0 && (
          <PrivacyNote>
            Las preguntas con datos sensibles no se analizan, para protegerlos:{' '}
            {sensitive.map((field) => field.label).join(', ')}.
          </PrivacyNote>
        )}
      </section>
    </div>
  );
}
