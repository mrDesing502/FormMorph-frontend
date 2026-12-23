import { FileQuestion, History, Send } from 'lucide-react';
import { Link } from 'react-router';
import { Can } from '@/components/can';
import { EmptyState } from '@/components/empty-state';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';

export function AnalysisSkeleton() {
  return (
    <SkeletonGroup label="Cargando análisis…">
      <Skeleton className="h-28 rounded-card" />
      <Skeleton className="h-64 rounded-card" />
      <div className="grid gap-3 lg:grid-cols-2">
        <Skeleton className="h-48 rounded-card" />
        <Skeleton className="h-48 rounded-card" />
      </div>
    </SkeletonGroup>
  );
}

export function FormNotFound() {
  return (
    <EmptyState
      icon={FileQuestion}
      title="No encontramos este formulario"
      description="Puede que ya se haya borrado o que la dirección esté mal escrita."
      action={
        <Link to="/app/formularios" className={buttonVariants({ variant: 'secondary' })}>
          Ver mis formularios
        </Link>
      }
    />
  );
}

export function Unpublished({ formId }: { formId: string }) {
  return (
    <EmptyState
      icon={Send}
      title="Aún no está publicado"
      description="El análisis aparece cuando publiques el formulario y lleguen respuestas."
      action={
        <Can capability="forms.write">
          <Link
            to={`/app/formularios/${encodeURIComponent(formId)}/editar`}
            className={buttonVariants({ variant: 'secondary' })}
          >
            Ir al editor
          </Link>
        </Can>
      }
    />
  );
}

export function VersionNotFound({ onReset }: { onReset: () => void }) {
  return (
    <EmptyState
      icon={History}
      title="No encontramos esa versión"
      description="La dirección pide una versión que no existe en este formulario."
      action={
        <Button variant="secondary" onClick={onReset}>
          Ver la versión actual
        </Button>
      }
    />
  );
}
