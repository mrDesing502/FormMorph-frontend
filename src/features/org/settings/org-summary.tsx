import type { Org } from './org-api';
import { daysText } from './retention-model';

const number = (value: number) => value.toLocaleString('es-GT');

export function OrgSummary({ org }: { org: Org }) {
  const rows = [
    ['Nombre', org.orgName],
    ['Industria', org.industry],
    ['Formularios permitidos', number(org.limits.maxForms)],
    ['Respuestas permitidas al mes', number(org.limits.maxResponsesPerMonth)],
    [
      'Retención de respuestas',
      org.retentionDays === null
        ? 'Sin borrado automático'
        : `Se borran después de ${daysText(org.retentionDays)}`,
    ],
  ] as const;

  return (
    <section
      aria-labelledby="ajustes-organizacion"
      className="flex flex-col gap-3 rounded-card border border-foreground/10 bg-card p-4"
    >
      <h2 id="ajustes-organizacion" className="text-lg">
        Tu organización
      </h2>
      <dl className="flex flex-col gap-3">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="font-semibold break-words tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">
        Los límites solo los puede cambiar el equipo de FormMorph.
      </p>
    </section>
  );
}
