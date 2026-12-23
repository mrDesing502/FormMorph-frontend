import { useId } from 'react';
import { ChoiceStatView } from '@/components/stats/choice-stat';
import { formatPercent } from '@/components/stats/format';
import { HiddenValue } from '@/components/stats/hidden-value';
import { NpsStatView } from '@/components/stats/nps-stat';
import { NumericStatView } from '@/components/stats/numeric-stat';
import { cn } from '@/lib/cn';
import { FIELD_FAMILIES, FIELD_TYPES } from '@/lib/field-types';
import type { FieldDef } from '@/lib/form-schema';
import type { FieldStat } from '@/lib/stats';

export interface FieldStatCardProps {
  field: FieldDef;
  stat: FieldStat | undefined;
  anonymous: boolean;
  total: number;
}

function Missing({ field, anonymous }: Pick<FieldStatCardProps, 'field' | 'anonymous'>) {
  if (field.sensitive) {
    return (
      <p className="text-muted-foreground">Los datos sensibles no se analizan para protegerlos.</p>
    );
  }
  return anonymous ? (
    <p>
      <HiddenValue />
    </p>
  ) : (
    <p className="text-muted-foreground">Sin datos</p>
  );
}

/** La respuesta de la API no trae el tipo: se cruza con el de la pregunta. */
function Body({ field, stat, anonymous, total }: FieldStatCardProps) {
  const missing = <Missing field={field} anonymous={anonymous} />;
  if (field.sensitive || !stat) return missing;
  if (!anonymous && total === 0) return <p className="text-muted-foreground">Sin respuestas</p>;

  switch (field.type) {
    case 'single_choice':
    case 'multi_choice':
    case 'yes_no':
      return 'counts' in stat ? (
        <ChoiceStatView field={field} stat={stat} anonymous={anonymous} total={total} />
      ) : (
        missing
      );
    case 'number':
    case 'scale':
      return 'distribution' in stat ? (
        <NumericStatView field={field} stat={stat} anonymous={anonymous} />
      ) : (
        missing
      );
    case 'nps':
      return 'nps' in stat ? <NpsStatView name={field.label} stat={stat} /> : missing;
    default:
      return 'answeredRate' in stat ? (
        <p className="flex flex-wrap items-baseline gap-2">
          <span className="font-display text-3xl tabular-nums">
            {formatPercent(stat.answeredRate, 1)}
          </span>
          <span className="text-sm text-muted-foreground">tasa de respuesta</span>
        </p>
      ) : (
        missing
      );
  }
}

export function FieldStatCard(props: FieldStatCardProps) {
  const titleId = useId();
  const { family, icon: Icon, name } = FIELD_TYPES[props.field.type];

  return (
    <article
      aria-labelledby={titleId}
      className="elevation-rest flex min-w-0 overflow-hidden rounded-card border"
    >
      <div aria-hidden="true" className={cn('w-1.5 shrink-0', FIELD_FAMILIES[family].stripeClass)} />
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <header className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Icon aria-hidden="true" className="size-4 shrink-0" />
            {name}
          </p>
          <h3 id={titleId} className="text-lg wrap-anywhere">
            {props.field.label}
          </h3>
        </header>
        <Body {...props} />
      </div>
    </article>
  );
}
