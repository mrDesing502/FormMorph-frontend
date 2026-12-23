import { Download, EyeOff } from 'lucide-react';
import { Link } from 'react-router';
import { errorMessage } from '@/api/errors';
import type { Segment } from '@/api/segments';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { useCan } from '@/components/use-can';
import { formatDate } from '@/lib/dates';
import { describeCondition } from '@/lib/describe-condition';
import type { Condition } from '@/lib/form-schema';
import { useCurrentVersion } from './use-current-version';

const fieldKeys = (condition: Condition): string[] => {
  if ('fieldKey' in condition) return [condition.fieldKey];
  return ('all' in condition ? condition.all : condition.any).flatMap(fieldKeys);
};

export function SegmentCard({ segment }: { segment: Segment }) {
  const canExport = useCan()('contacts.export');
  const { form, fields, failed } = useCurrentVersion(segment.formId);
  const missing = fields
    ? fieldKeys(segment.segment).some((key) => !fields.some((field) => field.fieldKey === key))
    : false;

  return (
    <li className="elevation-rest flex min-w-0 flex-col gap-2 rounded-card border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="min-w-0 text-lg break-words">{segment.name}</h2>
        {form?.anonymous && <Badge icon={EyeOff}>Anónimo</Badge>}
      </div>
      <p className="text-sm break-words text-muted-foreground">
        {form ? `Formulario: ${form.title} · ` : ''}
        <span className="tabular-nums">Creado: {formatDate(segment.createdAt)}</span>
      </p>
      {failed ? (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-sm">
            No pudimos cargar las preguntas de este segmento. {errorMessage(failed.error)}
          </p>
          <Button
            variant="secondary"
            size="sm"
            loading={failed.isFetching}
            onClick={() => void failed.refetch()}
          >
            Reintentar
          </Button>
        </div>
      ) : fields ? (
        <p className="break-words">{describeCondition(segment.segment, fields)}</p>
      ) : (
        <SkeletonGroup label="Cargando la condición…">
          <Skeleton />
        </SkeletonGroup>
      )}
      {missing && (
        <Alert tone="warning">
          Una pregunta de este filtro ya no está en la versión actual del formulario.
        </Alert>
      )}
      {canExport && form && !form.anonymous && (
        <Link
          to={`/app/formularios/${encodeURIComponent(segment.formId)}/respuestas?segmento=${encodeURIComponent(segment.id)}`}
          className={buttonVariants({ variant: 'secondary', className: 'self-start' })}
          aria-label={`Exportar contactos de ${segment.name}`}
        >
          <Download aria-hidden="true" className="size-4" />
          Exportar contactos
        </Link>
      )}
    </li>
  );
}
