import { EyeOff } from 'lucide-react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatDateTime } from '@/lib/dates';
import type { FormSummary } from '../api';
import { FormStatusBadge } from '../form-status';

export function FormCard({ form, canWrite }: { form: FormSummary; canWrite: boolean }) {
  const { id, title, status, currentVersion, anonymous, closesAt, updatedAt } = form;
  const target = canWrite && status !== 'archived' ? 'editar' : 'versiones';

  return (
    <li className="elevation-rest relative flex flex-col gap-2 rounded-card border bg-card p-4 transition-transform duration-fast ease-soft-out focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary hover:-translate-y-0.5 hover:shadow-raised motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-lg break-words">
          {/* El enlace se estira sobre la tarjeta: toda ella se puede tocar. */}
          <Link
            to={`/app/formularios/${encodeURIComponent(id)}/${target}`}
            className="outline-none after:absolute after:inset-0 after:rounded-card"
          >
            {title}
          </Link>
        </h2>
        <div className="flex flex-wrap gap-2">
          <FormStatusBadge status={status} />
          {anonymous && <Badge icon={EyeOff}>Anónimo</Badge>}
        </div>
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground tabular-nums">
        <li>{currentVersion === 0 ? 'Sin publicar' : `Versión ${currentVersion}`}</li>
        {closesAt && <li>Cierre: {formatDateTime(closesAt)}</li>}
        <li>Actualizado: {formatDate(updatedAt)}</li>
      </ul>
    </li>
  );
}
