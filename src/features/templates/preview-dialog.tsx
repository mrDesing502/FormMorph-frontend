import { Eye } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog';
import { Skeleton, SkeletonGroup } from '@/components/ui/skeleton';
import type { Template } from './api';
import type { CloneState } from './use-clone';
import { CloneErrorAlert, UseTemplateButton } from './use-template-button';

const FormPreview = lazy(() =>
  import('@/components/form-preview').then((module) => ({ default: module.FormPreview })),
);

type Props = { template: Template; clone: CloneState; describedBy: string };

export function PreviewDialog({ template, clone, describedBy }: Props) {
  const { id, title, fields, settings } = template;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="secondary" aria-describedby={describedBy}>
          <Eye aria-hidden="true" className="size-4" />
          Vista previa
        </Button>
      </DialogTrigger>
      <DialogContent
        title={title}
        description="Puedes responder para probarla. No se guarda nada."
        className="max-w-3xl p-4 sm:p-6"
      >
        <CloneErrorAlert id={id} clone={clone} />
        <div className="flex flex-wrap justify-end gap-2 empty:hidden">
          <UseTemplateButton id={id} clone={clone} />
        </div>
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
  );
}
