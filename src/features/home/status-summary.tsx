import type { FormStatus, FormSummary } from '@/api/forms';

const LABELS: Record<FormStatus, string> = {
  published: 'Publicados',
  draft: 'Borradores',
  archived: 'Archivados',
};

/** Cuenta solo lo cargado: la API no tiene un total de la organización. */
export function StatusSummary({ forms, hasMore }: { forms: FormSummary[]; hasMore: boolean }) {
  const counts = (Object.keys(LABELS) as FormStatus[])
    .map((status) => ({ status, count: forms.filter((form) => form.status === status).length }))
    .filter(({ count }) => count > 0);

  return (
    <section
      aria-labelledby="home-summary"
      className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border bg-card p-4"
    >
      <h2 id="home-summary" className="text-lg">
        Tus formularios
      </h2>
      <dl className="flex flex-col gap-2">
        {counts.map(({ status, count }) => (
          <div key={status} className="flex items-baseline justify-between gap-3">
            <dt>{LABELS[status]}</dt>
            <dd className="font-display text-2xl font-bold tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
      {hasMore && (
        <p className="text-sm text-muted-foreground">
          Conteo de los {forms.length} más recientes. Tienes más en «Formularios».
        </p>
      )}
    </section>
  );
}
