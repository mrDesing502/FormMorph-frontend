import { Eye } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import { SCALE_MAX, SCALE_MIN, type Draft, type FieldDef } from '@/lib/form-schema';

const FormPreview = lazy(() =>
  import('@/components/form-preview').then((module) => ({ default: module.FormPreview })),
);

const validBound = (value: number) =>
  Number.isInteger(value) && value >= SCALE_MIN && value <= SCALE_MAX;

/** El borrador puede tener valores a medias: se quitan para poder pintarlo. */
function drawable(field: FieldDef): FieldDef {
  if ('options' in field) {
    const options = field.options.map((option) => option.trim()).filter(Boolean);
    return { ...field, options: [...new Set(options)] };
  }
  if (field.type === 'scale') {
    const { min, max } = field;
    return validBound(min) && validBound(max) && min < max ? field : { ...field, min: 1, max: 5 };
  }
  if (field.type === 'number') {
    const next = { ...field };
    if (Number.isNaN(next.min)) delete next.min;
    if (Number.isNaN(next.max)) delete next.max;
    return next;
  }
  return field;
}

export function PreviewButton({
  title,
  draft,
  emptyDescription,
}: {
  title: string;
  draft: Draft;
  emptyDescription?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Eye aria-hidden="true" className="size-4" />
          Vista previa
        </Button>
      </DialogTrigger>
      <DialogContent
        title="Vista previa"
        description="Muestra lo que ves ahora, aunque no esté guardado. Nada se envía."
        className="max-w-4xl"
      >
        <Suspense
          fallback={
            <SkeletonGroup label="Cargando la vista previa…">
              <Skeleton className="h-40 rounded-card" />
            </SkeletonGroup>
          }
        >
          <FormPreview
            title={title}
            // Con los mismos recortes que al guardar.
            fields={draft.fields.map((field) =>
              drawable({ ...field, label: field.label.trim() }),
            )}
            settings={draft.settings}
            {...(emptyDescription !== undefined && { emptyDescription })}
          />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
