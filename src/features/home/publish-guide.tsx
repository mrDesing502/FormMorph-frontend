import { Send } from 'lucide-react';
import { Link } from 'react-router';
import type { FormSummary } from '@/api/forms';
import { EmptyState } from '@/components/empty-state';
import { buttonVariants } from '@/components/ui/button-variants';
import { useCan } from '@/components/use-can';
import { cn } from '@/lib/cn';
import { formPath } from './form-path';

/** Hay formularios, pero ninguno publicado entre los cargados. */
export function PublishGuide({
  draft,
  hasMore,
  className,
}: {
  /** El borrador más reciente, si hay alguno. */
  draft: FormSummary | undefined;
  hasMore: boolean;
  className?: string;
}) {
  const canWrite = useCan()('forms.write');
  const title = hasMore
    ? 'Ninguno de los más recientes está publicado'
    : 'Todavía no hay formularios publicados';
  const next = !canWrite
    ? 'Cuando alguien con permiso de edición publique uno, verás aquí sus respuestas.'
    : draft
      ? `Abre «${draft.title}», revisa las preguntas y toca «Publicar» para empezar a recibir respuestas.`
      : 'Crea uno nuevo y publícalo para empezar a recibir respuestas.';

  return (
    <div className={cn('elevation-rest min-w-0 rounded-block border bg-card', className)}>
      <EmptyState
        icon={Send}
        title={title}
        description={next}
        action={
          canWrite && (
            <Link
              to={draft ? formPath(draft.id, 'editar') : '/app/formularios'}
              className={buttonVariants({ variant: 'highlight' })}
            >
              {draft ? 'Continuar el borrador' : 'Ir a formularios'}
            </Link>
          )
        }
      />
    </div>
  );
}
