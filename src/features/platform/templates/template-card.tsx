import { Eye, Pencil, Tag, Trash2 } from 'lucide-react';
import { lazy, Suspense, useId } from 'react';
import { Link } from 'react-router';
import type { Template } from '@/api/templates';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { buttonVariants } from '@/components/ui/button-variants';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { LIST_PATH } from './template-editor';

const FormPreview = lazy(() =>
  import('@/components/form-preview').then((module) => ({ default: module.FormPreview })),
);

type Props = { template: Template; onDelete: (template: Template) => Promise<void> };

export function TemplateCard({ template, onDelete }: Props) {
  const { id, title, industry, description, fields, settings } = template;
  const titleId = useId();

  return (
    <li className="elevation-rest flex min-w-0 flex-col gap-3 rounded-card border bg-card p-4">
      <h2 id={titleId} className="text-lg wrap-anywhere">
        {title}
      </h2>
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge icon={Tag} className="min-w-0 wrap-anywhere">
          {industry}
        </Badge>
        <span className="tabular-nums">
          {fields.length === 1 ? '1 pregunta' : `${fields.length} preguntas`}
        </span>
      </div>
      {description && <p className="line-clamp-4 text-sm wrap-anywhere">{description}</p>}
      <div className="mt-auto flex flex-wrap gap-2">
        <Link
          to={`${LIST_PATH}/${encodeURIComponent(id)}`}
          aria-describedby={titleId}
          className={buttonVariants({ variant: 'secondary' })}
        >
          <Pencil aria-hidden="true" className="mr-2 size-4" />
          Editar
        </Link>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="secondary" aria-describedby={titleId}>
              <Eye aria-hidden="true" className="size-4" />
              Vista previa
            </Button>
          </DialogTrigger>
          <DialogContent
            title={title}
            description="Puedes responder para probarla. No se guarda nada."
            className="max-w-3xl p-4 sm:p-6"
          >
            <Suspense
              fallback={
                <SkeletonGroup label="Cargando la vista previa…">
                  <Skeleton className="h-64 rounded-card" />
                </SkeletonGroup>
              }
            >
              <FormPreview title={title} fields={fields} settings={settings} />
            </Suspense>
          </DialogContent>
        </Dialog>
        <ConfirmDialog
          trigger={
            <Button variant="ghost" aria-describedby={titleId}>
              <Trash2 aria-hidden="true" className="size-4" />
              Borrar
            </Button>
          }
          title={`¿Borrar «${title}»?`}
          description="Ninguna organización podrá usarla y no se puede deshacer. Los formularios que ya crearon con ella no cambian."
          actionLabel="Borrar plantilla"
          errorMessage="No pudimos confirmar que se borró. Revisa tu conexión e inténtalo de nuevo."
          onConfirm={() => onDelete(template)}
        />
      </div>
    </li>
  );
}
